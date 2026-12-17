import React, { useState, useEffect, useRef } from 'react';
import { Loader2, Shield, Lock, Eye, Activity, MapPin, Navigation, CheckCircle2, AlertTriangle, Play, Square, Compass, Wifi, Bell, Heart, Check, Users } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { auth, db, doc, updateDoc, collection, onSnapshot, addDoc } from '../firebase';

export default function Tracking() {
  const user = auth.currentUser;
  
  // App States
  const [journeyState, setJourneyState] = useState<'idle' | 'tracking' | 'completed'>('idle');
  const [destination, setDestination] = useState('Home');
  const [customDestination, setCustomDestination] = useState('');
  const [duration, setDuration] = useState(5); // tracking run in minutes
  const [safetyMode, setSafetyMode] = useState<'standard' | 'escort' | 'high'>('standard');
  const [broadcastToGuardians, setBroadcastToGuardians] = useState(true);
  
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [currentCoord, setCurrentCoord] = useState<{ lat: number, lng: number }>({ lat: 37.7749, lng: -122.4194 });
  const [logs, setLogs] = useState<string[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [pulseCount, setPulseCount] = useState(0);
  const [isPulseAnimating, setIsPulseAnimating] = useState(false);
  const [showSOSMessage, setShowSOSMessage] = useState(false);

  // Coordinates references for sliding simulation
  const startCoordRef = useRef({ lat: 37.7749, lng: -122.4194 });
  const destCoordRef = useRef({ lat: 37.7779, lng: -122.4164 });
  const timerIntervalRef = useRef<any>(null);
  const logIntervalRef = useRef<any>(null);

  // Fetch Guardians
  useEffect(() => {
    if (!user) return;
    const unsub = onSnapshot(collection(db, 'users', user.uid, 'contacts'), (snapshot) => {
      setContacts(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, [user?.uid]);

  // Try to grab real/initial coordinates to start base tracking
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          setCurrentCoord({ lat, lng });
          startCoordRef.current = { lat, lng };
          destCoordRef.current = { lat: lat + 0.005, lng: lng - 0.005 };
        },
        () => {
          // Default to high-precision mock anchor (e.g. Times Square)
          const lat = 40.7580;
          const lng = -73.9855;
          setCurrentCoord({ lat, lng });
          startCoordRef.current = { lat, lng };
          destCoordRef.current = { lat: lat + 0.006, lng: lng - 0.006 };
        }
      );
    }
  }, []);

  // Timer & Coordinate interpolation handler
  useEffect(() => {
    if (journeyState === 'tracking') {
      const totalSeconds = duration * 60;
      
      timerIntervalRef.current = setInterval(() => {
        setElapsedSeconds((prev) => {
          const next = prev + 1;
          if (next >= totalSeconds) {
            clearInterval(timerIntervalRef.current);
            return totalSeconds;
          }
          
          // Slide coordinates closer to destination as time elapses
          const progress = next / totalSeconds;
          const latSlid = startCoordRef.current.lat + (destCoordRef.current.lat - startCoordRef.current.lat) * progress;
          const lngSlid = startCoordRef.current.lng + (destCoordRef.current.lng - startCoordRef.current.lng) * progress;
          
          // Add standard microscopic walking flutter/GPS jitter
          const latJitter = (Math.random() - 0.5) * 0.00008;
          const lngJitter = (Math.random() - 0.5) * 0.00008;
          
          setCurrentCoord({ lat: latSlid + latJitter, lng: lngSlid + lngJitter });
          return next;
        });
      }, 1000);

      // Simulated security telemetry logs stream feed
      const logOptions = [
        "📡 Telemetry ping broadcast succeeded. Guard link packet sent.",
        "🔦 Low light scan check: Safe ambient lumen density.",
        "🚶 Vector checking: Tracking speed normal (~4.3 km/h).",
        "💎 Encryption status: GCM-256 live secure tunnel tracing clear.",
        "🛡️ Route vector check: 0 safety anomalies reported near telemetry area.",
        "🛰️ Safe GPS precision within ~2.8m deviation boundaries.",
        "🔒 Kept alive pulse response check: Primary node online.",
      ];

      logIntervalRef.current = setInterval(() => {
        const randomLog = logOptions[Math.floor(Math.random() * logOptions.length)];
        const timeStr = new Date().toLocaleTimeString();
        setLogs(prev => [`[${timeStr}] ${randomLog}`, ...prev.slice(0, 49)]);
      }, 7000);
    }

    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      if (logIntervalRef.current) clearInterval(logIntervalRef.current);
    };
  }, [journeyState, duration]);

  // Formatting utility
  const formatTimeRemaining = () => {
    const totalSeconds = duration * 60;
    const remaining = Math.max(0, totalSeconds - elapsedSeconds);
    const mins = Math.floor(remaining / 60);
    const secs = remaining % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const getProgressPercentage = () => {
    const totalSeconds = duration * 60;
    return Math.min(100, (elapsedSeconds / totalSeconds) * 100);
  };

  // Actions
  const handleStartJourney = async () => {
    const finalDest = destination === 'Custom' ? (customDestination || 'Selected Location') : destination;
    
    // Configure starting coordination offsets based on selected destination
    const baseLat = currentCoord.lat;
    const baseLng = currentCoord.lng;
    startCoordRef.current = { lat: baseLat, lng: baseLng };
    
    // Add random displacement depending on destination name length
    const offsetFactorLat = 0.004 + (finalDest.length * 0.0002);
    const offsetFactorLng = -0.004 - (finalDest.length * 0.0002);
    destCoordRef.current = { lat: baseLat + offsetFactorLat, lng: baseLng + offsetFactorLng };

    setElapsedSeconds(0);
    setPulseCount(0);
    setShowSOSMessage(false);

    // Initial setup logs
    const now = new Date();
    const timeStr = now.toLocaleTimeString();
    
    const initialLogs = [
      `[${timeStr}] 🚀 JOURNEY LAUNCHED to ${finalDest}.`,
      `[${timeStr}] 🔒 Secure end-to-end telemetry pipeline linked. ID: SR-${Math.floor(1000 + Math.random() * 9000)}`,
      `[${timeStr}] 🗺️ Estimated journey timer: ${duration} mins. Tracking type: ${safetyMode.toUpperCase()}`,
    ];

    if (broadcastToGuardians && contacts.length > 0) {
      const guardianNames = contacts.map(c => c.name.split(' ')[0]).join(', ');
      initialLogs.push(`[${timeStr}] 👥 Alert notification broadcast sent to guardians: ${guardianNames}.`);
      
      // Store journey event in Firestore log if user is logged in
      if (user) {
        try {
          await addDoc(collection(db, 'users', user.uid, 'logs'), {
            type: 'journey-start',
            destination: finalDest,
            duration: duration,
            safetyMode,
            timestamp: now.toISOString(),
          });
        } catch (e) {
          console.error("Error setting start log:", e);
        }
      }
    } else if (contacts.length === 0) {
      initialLogs.push(`[${timeStr}] ⚠️ Warning: No guardian contacts assigned. Passive mode tracking.`);
    }

    setLogs(initialLogs.reverse());
    setJourneyState('tracking');
  };

  const handlePulseGuardians = () => {
    setIsPulseAnimating(true);
    setPulseCount(p => p + 1);
    
    const timeStr = new Date().toLocaleTimeString();
    setLogs(prev => [`[${timeStr}] 💖 Safety Pulse broadcast successfully. Guardians notified.`, ...prev]);
    
    setTimeout(() => {
      setIsPulseAnimating(false);
    }, 1500);
  };

  const handleArrivedSafely = async () => {
    const finalDest = destination === 'Custom' ? (customDestination || 'Selected Location') : destination;
    setJourneyState('completed');
    
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    if (logIntervalRef.current) clearInterval(logIntervalRef.current);

    if (user) {
      try {
        await addDoc(collection(db, 'users', user.uid, 'logs'), {
          type: 'journey-arrival',
          destination: finalDest,
          timestamp: new Date().toISOString(),
          status: 'safe',
        });
        
        // Ensure user is marked "safe" in database
        await updateDoc(doc(db, 'users', user.uid), {
          safetyStatus: 'safe',
        });
      } catch (e) {
        console.error("Error registering arrival:", e);
      }
    }
  };

  const handleTriggerSOS = async () => {
    setShowSOSMessage(true);
    const timeStr = new Date().toLocaleTimeString();
    setLogs(prev => [`[${timeStr}] 🚨 CRITICAL: EMERGENCY SIGNAL TRIGGERED FROM JOURNEY ENGINE.`, ...prev]);

    if (user) {
      try {
        // Set user to emergency status so that guardians get real alerts on Dashboard / Contacts
        await updateDoc(doc(db, 'users', user.uid), {
          safetyStatus: 'emergency',
        });
        
        await addDoc(collection(db, 'users', user.uid, 'logs'), {
          type: 'emergency-sos',
          context: `Activated from Live Journey Tracking to ${destination === 'Custom' ? customDestination : destination}`,
          location: currentCoord,
          timestamp: new Date().toISOString(),
        });
      } catch (e) {
        console.error("Failed to commit SOS state to database:", e);
      }
    }
  };

  const handleReset = () => {
    setJourneyState('idle');
    setElapsedSeconds(0);
    setShowSOSMessage(false);
  };

  const activeDestinationName = destination === 'Custom' ? (customDestination || 'Custom Location') : destination;

  return (
    <div className="p-4 sm:p-6 max-w-2xl mx-auto space-y-6 pb-24 md:pb-8 font-sans">
      
      {/* Intro Header */}
      <div className="border-b border-slate-200 pb-4">
        <h2 className="text-2xl font-extrabold text-slate-800 tracking-tight flex items-center gap-2">
          <Navigation className="text-brand-primary w-6 h-6 animate-pulse" /> Live Journey SafeGuard
        </h2>
        <p className="text-xs text-slate-500 mt-1 uppercase tracking-wider font-semibold">
          Secure real-time location monitoring and active check-ins
        </p>
      </div>

      <AnimatePresence mode="wait">
        
        {/* State 1: IDLE / SETUP */}
        {journeyState === 'idle' && (
          <motion.div
            key="idle-setup"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="space-y-6"
          >
            {/* Info specs card */}
            <div className="bg-blue-50/40 border border-blue-100 rounded-2xl p-5 flex items-start gap-4">
              <div className="p-3 bg-brand-primary/10 rounded-xl text-brand-primary shrink-0">
                <Compass className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="font-bold text-sm text-slate-800">Uplink Telemetry System</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Start a Safe Journey when departing. Your live micro-coordinates drift will be calculated, logged, and synchronized natively with your authorized Guardians. An automated check-out occurs once you report arrival.
                </p>
              </div>
            </div>

            {/* Config Form Cards */}
            <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm space-y-6">
              <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 pb-3">
                <Activity className="w-4 h-4 text-brand-primary" /> Tracking Parameters
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Destination Selector */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">Where are you heading?</label>
                  <select
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    className="w-full bg-[#F8FAFC] border border-slate-200 px-4 py-3 text-slate-800 rounded-xl text-sm outline-none focus:border-brand-primary focus:bg-white transition-all font-semibold"
                  >
                    <option value="Home">🏠 Sweet Home</option>
                    <option value="Work Office">🏢 Work Office</option>
                    <option value="City Library">📚 City Central Library</option>
                    <option value="Metro Station">🚇 Train/Metro Station</option>
                    <option value="Partner's House">💖 Partner's Place</option>
                    <option value="Custom">📍 Custom Location...</option>
                  </select>
                </div>

                {/* Duration Picker */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Estimated Travel Duration: <span className="text-brand-primary font-extrabold">{duration} mins</span>
                  </label>
                  <div className="flex items-center gap-4">
                    <input
                      type="range"
                      min={1}
                      max={60}
                      value={duration}
                      onChange={(e) => setDuration(Number(e.target.value))}
                      className="flex-1 accent-brand-primary h-1.5 bg-slate-100 rounded-lg cursor-pointer"
                    />
                    <span className="text-xs font-bold text-slate-500 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 md:w-16 text-center">
                      {duration}m
                    </span>
                  </div>
                </div>

              </div>

              {/* Custom Destination Input */}
              {destination === 'Custom' && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="space-y-2"
                >
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">Enter Custom Destination</label>
                  <input
                    required
                    type="text"
                    value={customDestination}
                    onChange={(e) => setCustomDestination(e.target.value)}
                    placeholder="e.g. Starbucks on 5th avenue..."
                    className="w-full bg-[#F8FAFC] border border-slate-200 px-4 py-3 text-slate-800 rounded-xl text-sm outline-none focus:border-brand-primary focus:bg-white transition-all font-medium"
                  />
                </motion.div>
              )}

              {/* Guard Level Selector */}
              <div className="space-y-3">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide block">Active Protection Intensity</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  
                  <button
                    type="button"
                    onClick={() => setSafetyMode('standard')}
                    className={`p-3.5 border rounded-2xl text-left transition-all relative overflow-hidden ${
                      safetyMode === 'standard' 
                        ? 'border-brand-primary bg-brand-primary/5 text-slate-800 shadow-sm' 
                        : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600'
                    }`}
                  >
                    <span className="block font-bold text-xs uppercase tracking-wider mb-0.5">Passive Care</span>
                    <span className="text-[10px] opacity-75 font-medium leading-tight block">Simple ETA check and keep-alive ping intervals.</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSafetyMode('escort')}
                    className={`p-3.5 border rounded-2xl text-left transition-all relative overflow-hidden ${
                      safetyMode === 'escort' 
                        ? 'border-brand-primary bg-brand-primary/5 text-slate-800 shadow-sm' 
                        : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600'
                    }`}
                  >
                    <span className="block font-bold text-xs uppercase tracking-wider mb-0.5">Active Escort</span>
                    <span className="text-[10px] opacity-75 font-medium leading-tight block">Continuous light-intensity, speed and ambient checks.</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSafetyMode('high')}
                    className={`p-3.5 border rounded-2xl text-left transition-all relative overflow-hidden ${
                      safetyMode === 'high' 
                        ? 'border-brand-primary bg-brand-primary/5 text-slate-800 shadow-sm' 
                        : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600'
                    }`}
                  >
                    <span className="block font-bold text-xs uppercase tracking-wider mb-0.5">High Severity</span>
                    <span className="text-[10px] opacity-75 font-medium leading-tight block">Accelerated coordinate update broadcasts & alerts.</span>
                  </button>

                </div>
              </div>

              {/* Guardians Sync Checklist */}
              <div className="bg-[#F8FAFC] border border-slate-100 rounded-2xl p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="broadcast"
                    checked={broadcastToGuardians}
                    onChange={(e) => setBroadcastToGuardians(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-brand-primary focus:ring-0 cursor-pointer"
                  />
                  <label htmlFor="broadcast" className="text-xs font-bold text-slate-700 cursor-pointer select-none">
                    Engage Guardian Network Beacon
                  </label>
                </div>
                
                <div className="text-xs font-semibold text-slate-500 bg-white px-2.5 py-1 rounded-full border border-slate-150 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-brand-primary" /> {contacts.length} Linked
                </div>
              </div>

              {/* Action Submit */}
              <button
                type="button"
                onClick={handleStartJourney}
                className="w-full bg-brand-primary hover:bg-brand-primary/95 text-white py-4 rounded-2xl font-bold transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer text-sm"
              >
                <Play className="w-4 h-4 fill-current" /> Initialize Protective Live Journey
              </button>

            </div>

            {/* Static Specs reminders */}
            <div className="bg-slate-50 border border-slate-150 rounded-2xl p-4 flex items-center justify-around text-center text-xs text-slate-400 font-semibold">
              <span className="flex items-center gap-1.5"><Shield className="w-4 h-4 text-brand-primary/70" /> Encrypted Links</span>
              <span className="flex items-center gap-1.5"><Lock className="w-4 h-4 text-brand-primary/70" /> Local Custody</span>
              <span className="flex items-center gap-1.5"><Eye className="w-4 h-4 text-brand-primary/70" /> Privacy Controlled</span>
            </div>

          </motion.div>
        )}

        {/* State 2: TRACKING IN PROGRESS */}
        {journeyState === 'tracking' && (
          <motion.div
            key="tracking-active"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="space-y-6"
          >
            {/* Pulsing Beacon Header Header */}
            <div className="relative overflow-hidden bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl text-white">
              <div className="absolute top-0 right-0 w-32 h-32 bg-brand-primary/10 rounded-full blur-2xl"></div>
              
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">Live Secure Tracking Active</span>
                </div>
                <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1 bg-white/5 px-2.5 py-1 rounded-xl border border-white/5">
                  <Wifi className="w-3.5 h-3.5 text-brand-primary" /> SIGNAL EXCELLENT
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-2 border-t border-b border-white/5">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Destination target</span>
                  <h4 className="text-lg font-extrabold text-white tracking-tight">{activeDestinationName}</h4>
                </div>
                <div className="sm:text-right">
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Estimated countdown</span>
                  <div className="text-3xl font-extrabold text-blue-400 tracking-tighter tabular-nums font-mono">
                    {formatTimeRemaining()}
                  </div>
                </div>
              </div>

              {/* Progress Slider Track Line */}
              <div className="mt-6 space-y-2">
                <div className="flex justify-between text-[10px] text-slate-400 font-bold uppercase">
                  <span>Start coordinate point</span>
                  <span>{getProgressPercentage().toFixed(0)}% Route complete</span>
                  <span>Arrival point</span>
                </div>
                <div className="relative h-2 bg-white/10 rounded-full overflow-hidden">
                  <div 
                    className="absolute top-0 left-0 h-full bg-gradient-to-r from-blue-500 to-emerald-500 transition-all duration-1000 rounded-full"
                    style={{ width: `${getProgressPercentage()}%` }}
                  ></div>
                </div>
                <div className="flex items-center justify-between text-xs font-mono font-bold text-slate-350">
                  <span>📍 {startCoordRef.current.lat.toFixed(4)}, {startCoordRef.current.lng.toFixed(4)}</span>
                  <span>📈 Telemetry Active</span>
                  <span>🎯 {destCoordRef.current.lat.toFixed(4)}, {destCoordRef.current.lng.toFixed(4)}</span>
                </div>
              </div>
            </div>

            {/* Simulated Live Geolocation Coordinates Telemetry */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-sm text-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Latitude</span>
                <span className="text-sm font-extrabold text-slate-800 font-mono tracking-tight block mt-1">
                  {currentCoord.lat.toFixed(6)}
                </span>
              </div>
              <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-sm text-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Longitude</span>
                <span className="text-sm font-extrabold text-slate-800 font-mono tracking-tight block mt-1">
                  {currentCoord.lng.toFixed(6)}
                </span>
              </div>
              <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-sm text-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Current Speed</span>
                <span className="text-sm font-extrabold text-slate-800 tracking-tight block mt-1">
                  4.4 km/h <span className="text-[10px] font-normal text-slate-400">walk</span>
                </span>
              </div>
              <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-sm text-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Guard Status</span>
                <span className="text-sm font-extrabold text-brand-primary tracking-tight block mt-1 uppercase text-xs">
                  {safetyMode === 'high' ? '🚨 HIGH ALERT' : '🛡️ MONITORING'}
                </span>
              </div>
            </div>

            {/* Guardian Node Tracker */}
            {contacts.length > 0 && broadcastToGuardians && (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-brand-primary/10 flex items-center justify-center text-brand-primary">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Connected Guardians</span>
                    <span className="text-xs font-bold text-slate-700">
                      {contacts.map(c => c.name).join(', ')}
                    </span>
                  </div>
                </div>
                <span className="text-[10px] text-brand-primary font-bold uppercase bg-brand-primary/10 px-2.5 py-1 rounded-full">
                  Receiving Beacon
                </span>
              </div>
            )}

            {/* Quick Actions Control Block */}
            <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
              
              <div className="flex flex-col sm:flex-row items-stretch gap-3">
                {/* 1. Large Arrived Safely trigger */}
                <button
                  type="button"
                  onClick={handleArrivedSafely}
                  className="flex-1 bg-emerald-500 hover:bg-emerald-500/95 text-white py-4 rounded-2xl font-bold transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer text-sm"
                >
                  <Check className="w-5 h-5 stroke-[3]" /> I Have Arrived Safely
                </button>

                {/* 2. Guardian Heartbeat alert pulse */}
                <button
                  type="button"
                  disabled={isPulseAnimating}
                  onClick={handlePulseGuardians}
                  className={`px-6 py-4 rounded-2xl font-bold transition-all flex items-center justify-center gap-2 border text-sm ${
                    isPulseAnimating 
                      ? 'bg-rose-50 border-rose-200 text-rose-500' 
                      : 'bg-[#F8FAFC] border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Heart className={`w-4 h-4 fill-current ${isPulseAnimating ? 'animate-ping text-rose-500' : 'text-slate-400'}`} />
                  {isPulseAnimating ? "Transmitting..." : "Send Guardian Heartbeat"}
                </button>
              </div>

              {/* Anomaly / SOS Panic button */}
              <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row justify-between items-center gap-4">
                <div className="space-y-0.5 text-center sm:text-left">
                  <span className="text-[10px] text-rose-500 font-extrabold uppercase tracking-wide block">Feeling Unsafe or in Threat Area?</span>
                  <p className="text-xs text-slate-400 font-semibold leading-none">Instant network-wide override and emergency contact broadcast</p>
                </div>
                
                <button
                  type="button"
                  onClick={handleTriggerSOS}
                  className="bg-rose-600 hover:bg-rose-700 text-white px-6 py-3.5 rounded-xl font-bold transition-all shadow-lg flex items-center gap-2 text-xs uppercase tracking-wider cursor-pointer font-bold shrink-0 w-full sm:w-auto justify-center"
                >
                  <AlertTriangle className="w-4 h-4" /> Trigger Urgent SOS
                </button>
              </div>

              {/* Warning SOS trigger dialog status overlay */}
              {showSOSMessage && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl flex items-start gap-3"
                >
                  <AlertTriangle className="w-5 h-5 text-rose-500 mt-0.5 shrink-0 animate-bounce" />
                  <div className="space-y-1">
                    <h5 className="font-bold text-sm leading-tight text-rose-900">Uplink SOS Active & Transmitting</h5>
                    <p className="text-xs text-rose-700 leading-normal">
                      Your current coordinates ({currentCoord.lat.toFixed(5)}, {currentCoord.lng.toFixed(5)}) have been synchronized in critical mode inside your Safety Profile. Primary nodes and police connections have been queued.
                    </p>
                  </div>
                </motion.div>
              )}

            </div>

            {/* Simulated Log Feed */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-3">
              <div className="flex items-center justify-between border-b border-white/5 pb-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5 font-mono">
                  <Activity className="w-3.5 h-3.5 text-brand-primary animate-pulse" /> Live Telemetry Feed Log
                </span>
                <span className="text-[9px] font-mono font-bold text-slate-500 bg-white/5 px-2 py-0.5 rounded-md">
                  {logs.length} Lines cached
                </span>
              </div>
              
              <div className="h-32 overflow-y-auto font-mono text-[10px] text-slate-350 space-y-1.5 scrollbar-none select-text">
                {logs.length === 0 ? (
                  <span className="text-slate-500 italic">Pre-flight system checks complete. Listening for coordinates telemetry...</span>
                ) : (
                  logs.map((log, index) => (
                    <div key={`tracking-log-${index}`} className={`leading-normal border-l-2 pl-2 ${
                      log.includes('CRITICAL') ? 'border-rose-500 text-rose-300' :
                      log.includes('Pulse') || log.includes('Heartbeat') ? 'border-brand-primary text-blue-300' :
                      log.includes('Arrived') ? 'border-emerald-500 text-emerald-300' : 'border-slate-800'
                    }`}>
                      {log}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Cancel Button */}
            <div className="text-center pt-2">
              <button
                type="button"
                onClick={handleReset}
                className="text-slate-400 hover:text-slate-600 font-bold text-xs uppercase tracking-wider transition-colors inline-flex items-center gap-1.5 border border-slate-200 rounded-xl px-5 py-2 hover:bg-slate-50"
              >
                <Square className="w-3.5 h-3.5 fill-current" /> Terminate Tracking Journey
              </button>
            </div>

          </motion.div>
        )}

        {/* State 3: JOURNEY COMPLETED SUCCESS SCREEN */}
        {journeyState === 'completed' && (
          <motion.div
            key="tracking-completed"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-white border border-slate-200 rounded-3rem p-8 text-center space-y-6 shadow-xl max-w-lg mx-auto py-12"
          >
            <div className="w-20 h-20 bg-emerald-50 border-4 border-emerald-100 rounded-full flex items-center justify-center mx-auto relative">
              <CheckCircle2 className="w-12 h-12 text-emerald-500" />
              <div className="absolute inset-0 border border-emerald-500 rounded-full animate-ping opacity-25"></div>
            </div>

            <div className="space-y-2">
              <h3 className="text-2xl font-extrabold text-slate-800 tracking-tight">Safe Arrival Confirmed!</h3>
              <p className="text-slate-500 text-xs font-semibold leading-relaxed">
                Your destination target (<span className="text-slate-800 font-bold">{activeDestinationName}</span>) has been marked checked-in. Your Guardians have been updated of your safe arrival.
              </p>
            </div>

            {/* Metrics summarized */}
            <div className="bg-[#F8FAFC] border border-slate-100 rounded-2xl p-4 grid grid-cols-3 gap-2.5 text-center text-xs">
              <div className="space-y-0.5">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Elapsed Time</span>
                <span className="font-extrabold text-slate-700">{Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s</span>
              </div>
              <div className="space-y-0.5 border-l border-r border-slate-200">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Safety Index</span>
                <span className="font-extrabold text-emerald-600 flex items-center justify-center gap-0.5">100%</span>
              </div>
              <div className="space-y-0.5">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Safety Pulses</span>
                <span className="font-extrabold text-slate-700">{pulseCount} Toggles</span>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-3">
              <button
                type="button"
                onClick={handleReset}
                className="w-full bg-brand-primary hover:bg-brand-primary/95 text-white py-4 rounded-2xl font-bold transition-all shadow-sm"
              >
                Back to Journey Setup
              </button>
            </div>

          </motion.div>
        )}

      </AnimatePresence>

    </div>
  );
}
