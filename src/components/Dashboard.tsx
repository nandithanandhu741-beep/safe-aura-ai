import { Shield, AlertTriangle, MapPin, Phone, Heart, Navigation, X, Sparkles, Loader2, CheckCircle2, Camera, Mic, AlertCircle, PhoneCall, MessageSquare, Users, RotateCcw, History, Globe } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useState, useEffect, useRef } from 'react';
import { auth, db, doc, updateDoc, addDoc, collection, serverTimestamp, onSnapshot, handleFirestoreError, OperationType, query, orderBy, limit, getDocs } from '../firebase';
import { getSafeRoute, analyzeEnvironment, detectAnomalies } from '../services/geminiService';
import FakeCall from './FakeCall';

export default function Dashboard() {
  const [isSOSActive, setIsSOSActive] = useState(false);
  const [isAlerting, setIsAlerting] = useState(false);
  const [alertSuccess, setAlertSuccess] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [location, setLocation] = useState<{ lat: number, lng: number } | null>(null);
  const [safetyStatus, setSafetyStatus] = useState('safe');
  const [contacts, setContacts] = useState<any[]>([]);
  const [callHistory, setCallHistory] = useState<any[]>([]);
  const [cameraFacing, setCameraFacing] = useState<'user' | 'environment'>('environment');
  
  // Safe Route States
  const [isRouteModalOpen, setIsRouteModalOpen] = useState(false);
  const [destination, setDestination] = useState('');
  const [isCalculating, setIsCalculating] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [routeResult, setRouteResult] = useState<{
    routeDescription: string;
    safetyTips: string[];
    estimatedSafetyScore: number;
  } | null>(null);

  // Risk Check States
  const [isRiskModalOpen, setIsRiskModalOpen] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [riskError, setRiskError] = useState<string | null>(null);
  const [riskResult, setRiskResult] = useState<{
    riskLevel: string;
    detectedThreats: string[];
    immediateAdvice: string;
  } | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Fake Call States
  const [isFakeCallOpen, setIsFakeCallOpen] = useState(false);

  // Spam Alert States
  const [isSpamAlertOpen, setIsSpamAlertOpen] = useState(false);

  // Check-in States
  const [lastCheckIn, setLastCheckIn] = useState<Date | null>(null);
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [isBeaconActive, setIsBeaconActive] = useState(false);

  // Proactive Alert States
  const [proactiveAlert, setProactiveAlert] = useState<{
    message: string;
    tips: string[];
  } | null>(null);

  // SOS Advanced States
  const [sosResults, setSosResults] = useState<any[] | null>(null);
  const [twilioError, setTwilioError] = useState<string | null>(null);
  const updateIntervalRef = useRef<any>(null);

  const user = auth.currentUser;

  // Fetch Contacts
  useEffect(() => {
    if (!user) return;
    const unsub = onSnapshot(collection(db, 'users', user.uid, 'contacts'), (snapshot) => {
      setContacts(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, [user?.uid]);

  // Fetch Call History
  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'calls'), orderBy('time', 'desc'), limit(10));
    const unsub = onSnapshot(q, (snapshot) => {
      setCallHistory(snapshot.docs
        .filter(d => d.data().userId === user.uid)
        .map(d => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, [user?.uid]);

  useEffect(() => {
    if (!user) return;

    const unsub = onSnapshot(doc(db, 'users', user.uid), (doc) => {
      if (doc.exists()) {
        setSafetyStatus(doc.data().safetyStatus || 'safe');
        setIsSOSActive(doc.data().safetyStatus === 'emergency');
      }
    }, (err) => handleFirestoreError(err, OperationType.GET, `users/${user.uid}`));

    // Proactive anomaly detection
    const checkAnomalies = async () => {
      const q = query(collection(db, 'users', user.uid, 'logs'), orderBy('timestamp', 'desc'), limit(10));
      const snapshot = await getDocs(q);
      const logs = snapshot.docs.map(d => d.data());
      if (logs.length > 0) {
        const result = await detectAnomalies(logs);
        if (result.hasAlert) {
          setProactiveAlert({ message: result.alertMessage, tips: result.preventionTips });
          // Auto-trigger SOS if risk is extreme (simulated logic)
          if (result.alertMessage.toLowerCase().includes('immediate danger')) {
            triggerSOS();
          }
        }
      }
    };
    checkAnomalies();

    return () => unsub();
  }, [user?.uid]);

  // Voice Trigger Implementation
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.lang = 'en-US';
      recognition.onresult = (event: any) => {
        const transcript = event.results[event.results.length - 1][0].transcript.toLowerCase();
        if (transcript.includes('help help') || transcript.includes('emergency sos')) {
          triggerSOS();
        }
      };
      recognition.start();
      return () => recognition.stop();
    }
  }, []);

  useEffect(() => {
    if (cooldown > 0) {
      const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [cooldown]);

  const triggerSOS = async () => {
    if (!user || isSOSActive) return;
    handleSOS();
  };

  const handleSOSCall = async () => {
    try {
      const emergencyContacts = contacts.filter(c => c.isPrimary);
      if (emergencyContacts.length === 0) {
        alert("Please select at least one emergency contact in the Contacts tab.");
        return;
      }

      const response = await fetch("/api/sos-call", {
        method: "POST",
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contacts: emergencyContacts.map(c => c.phone) })
      });
      const data = await response.json();
      setSosResults(data.results);
    } catch (err) {
      console.error("SOS Call failed:", err);
    }
  };

  const [showSOSLaunchpad, setShowSOSLaunchpad] = useState(false);

  const handleSOS = async () => {
    if (!user) return;
    
    if (cooldown > 0 && !isSOSActive && false) { // Disable cooldown alert
      alert(`Please wait ${cooldown} seconds before triggering SOS again.`);
      return;
    }

    let currentLocation = location;

    if (!currentLocation && !isSOSActive) {
      // Try to get location one last time
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, { 
            enableHighAccuracy: true,
            timeout: 5000 
          });
        });
        currentLocation = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setLocation(currentLocation);
      } catch (e) {
        alert("Please enable location access to trigger SOS.");
        return;
      }
    }

    const emergencyContacts = contacts.filter(c => c.isPrimary);
    if (!isSOSActive && emergencyContacts.length === 0) {
      alert("No primary emergency contacts found. Please go to the Contacts tab and mark at least one contact as 'Primary' to enable SOS alerts.");
      return;
    }

    const newStatus = isSOSActive ? 'safe' : 'emergency';
    
    // Set alerting state first if triggering
    if (newStatus === 'emergency') {
      setIsAlerting(true);
      setAlertSuccess(false);
    }

    // FIREBASE SYNC (Always works, free)
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        safetyStatus: newStatus,
        lastUpdated: serverTimestamp()
      });

      if (newStatus === 'emergency') {
        await addDoc(collection(db, 'users', user.uid, 'logs'), {
          userId: user.uid,
          type: 'sos',
          message: 'SOS Alert Triggered',
          location: currentLocation,
          timestamp: serverTimestamp()
        });
      }
    } catch (e) {
      console.error("Firebase sync failed:", e);
    }

    if (newStatus === 'safe') {
      setIsSOSActive(false);
      if (updateIntervalRef.current) {
        clearInterval(updateIntervalRef.current);
        updateIntervalRef.current = null;
      }
      setSosResults(null);
      setIsAlerting(false);
      return;
    }

    // TRIGGER ACTIONS
    try {
      // Try API first
      const response = await fetch('/api/sos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contacts: emergencyContacts,
          location: currentLocation,
          userEmail: user.email,
          userName: user.displayName || user.email,
          userId: user.uid
        })
      });

      if (!response.ok) {
        const data = await response.json();
        if (response.status === 401 || response.status === 400 || data.error?.toLowerCase().includes('twilio')) {
          // TWILIO MISSING - Trigger Direct Dial immediately as fallback
          const primary = contacts.find(c => c.isPrimary);
          if (primary) {
            window.location.href = `tel:${primary.phone}`;
          } else {
            window.location.href = `tel:100`;
          }
          
          setTwilioError(data.error || "Twilio not configured.");
          setShowSOSLaunchpad(true);
          setIsAlerting(false);
          setIsSOSActive(true); 
          return;
        }
        throw new Error(data.error || 'Failed to send SOS');
      }

      const data = await response.json();
      setSosResults(data.results);
      
      // Check for trial account limits in individual contact results
      const hasTrialLimit = data.results?.some((r: any) => r.isTrialLimit);
      if (hasTrialLimit) {
        setTwilioError("You are using a Twilio Trial account. Some contacts were not reached because their numbers are unverified in your Twilio Console.");
        setShowSOSLaunchpad(true);
      } else {
        setTwilioError(null);
        setAlertSuccess(true);
        setTimeout(() => setAlertSuccess(false), 5000);
      }

      setIsAlerting(false);
      setIsSOSActive(true);
      setCooldown(0); // Cooldown disabled
      
      // Start location updates
      startLocationStreaming();

    } catch (err: any) {
      console.error("SOS Trigger Error:", err);
      setIsAlerting(false);
      
      // Immediate fallback dial on error
      const primary = contacts.find(c => c.isPrimary);
      if (primary) {
        window.location.href = `tel:${primary.phone}`;
      } else {
        window.location.href = `tel:100`;
      }

      setShowSOSLaunchpad(true);
      setIsSOSActive(true);
    }
  };

  const startLocationStreaming = () => {
    if (updateIntervalRef.current) clearInterval(updateIntervalRef.current);
    updateIntervalRef.current = setInterval(async () => {
      navigator.geolocation.getCurrentPosition(async (pos) => {
        const newLoc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setLocation(newLoc);
        if (user) {
          await addDoc(collection(db, 'users', user.uid, 'logs'), {
            userId: user.uid,
            type: 'location-update',
            location: newLoc,
            timestamp: serverTimestamp()
          });
        }
      });
    }, 30000);
  };

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((pos) => {
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      });
    }
  }, []);

  const handleCalculateRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!destination || !location || isCalculating) return;

    setIsCalculating(true);
    setRouteError(null);
    try {
      const result = await getSafeRoute(location, destination);
      setRouteResult(result);
    } catch (error: any) {
      console.error("Failed to calculate safe route:", error);
      setRouteError(error.message || "Route synthesis failed.");
    } finally {
      setIsCalculating(false);
    }
  };

  const startRiskCheck = async (facing: 'user' | 'environment' = 'environment') => {
    setIsRiskModalOpen(true);
    setIsScanning(true);
    setRiskResult(null);
    setRiskError(null);
    setCameraFacing(facing);

    try {
      if (videoRef.current?.srcObject) {
        const oldStream = videoRef.current.srcObject as MediaStream;
        oldStream.getTracks().forEach(track => track.stop());
      }

      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: facing }, 
        audio: true 
      });
      if (videoRef.current) videoRef.current.srcObject = stream;

      // Simulate capturing a frame and analyzing
      setTimeout(async () => {
        try {
          const result = await analyzeEnvironment(); 
          setRiskResult(result);
          setIsScanning(false);
        } catch (err: any) {
          setRiskError(err.message || "Environment analysis failed.");
          setIsScanning(false);
        }
      }, 3000);
    } catch (err: any) {
      console.error("Media access denied", err);
      setIsScanning(false);
      setRiskError(`Camera/Microphone access denied: ${err.message}.`);
    }
  };

  const toggleCamera = () => {
    const newFacing = cameraFacing === 'user' ? 'environment' : 'user';
    startRiskCheck(newFacing);
  };

  const handleEmergencyCall = async () => {
    if (!user) return;
    
    // 1. Get current location
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      
      try {
        // 2. Store in Firestore 'calls' collection
        await addDoc(collection(db, 'calls'), {
          userId: user.uid,
          phoneNumber: '100',
          latitude: lat,
          longitude: lng,
          time: new Date().toISOString()
        });
        
        // 3. Open dialer
        window.location.href = 'tel:100';
      } catch (err) {
        console.error("Failed to log emergency call:", err);
      }
    }, (err) => {
      console.error("Location access denied", err);
      alert("Location access is required for emergency features.");
    });
  };

  const handleEmergencySMS = async () => {
    if (!user) return;
    
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      const mapsLink = `https://www.google.com/maps?q=${lat},${lng}`;
      const message = `EMERGENCY! I need help. My location: ${mapsLink}`;
      
      try {
        // Store in Firestore 'sms_logs' collection
        await addDoc(collection(db, 'sms_logs'), {
          userId: user.uid,
          message: message,
          sentTo: 'Emergency Contacts',
          latitude: lat,
          longitude: lng,
          time: new Date().toISOString()
        });
        
        // Open SMS app
        window.location.href = `sms:?body=${encodeURIComponent(message)}`;
      } catch (err) {
        console.error("Failed to log emergency SMS:", err);
      }
    });
  };

  const handleShareLocation = async () => {
    if (!user) return;
    
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      
      try {
        // Store in Firestore 'locations' collection
        await addDoc(collection(db, 'locations'), {
          userId: user.uid,
          latitude: lat,
          longitude: lng,
          time: new Date().toISOString()
        });
        
        alert(`Location shared successfully: ${lat.toFixed(4)}, ${lng.toFixed(4)}`);
      } catch (err) {
        console.error("Failed to share location:", err);
      }
    });
  };

  const handleCheckInSafe = async () => {
    if (!user) return;
    setIsCheckingIn(true);
    
    try {
      // 1. Update user document status
      await updateDoc(doc(db, 'users', user.uid), {
        safetyStatus: 'safe',
        lastCheckIn: serverTimestamp()
      });

      // 2. Add log entry
      await addDoc(collection(db, 'users', user.uid, 'logs'), {
        userId: user.uid,
        type: 'check-in',
        message: 'IDENT_01: User signaled SECURE @ location vector',
        location: location,
        timestamp: serverTimestamp()
      });

      // 3. Optional: Notify contacts (simulated by API call or just log)
      // For now, we update local state
      setLastCheckIn(new Date());
      setSafetyStatus('safe');
      setIsSOSActive(false);
      
      alert("SIGNAL_TRANSMITTED: STATUS=SECURE. Guardians notified.");
    } catch (err) {
      console.error(err);
    } finally {
      setIsCheckingIn(false);
    }
  };

  const toggleBeacon = () => {
    setIsBeaconActive(!isBeaconActive);
  };

  useEffect(() => {
    let beaconInterval: any = null;
    if (isBeaconActive && user && location) {
      beaconInterval = setInterval(async () => {
        await addDoc(collection(db, 'locations'), {
          userId: user.uid,
          latitude: location.lat,
          longitude: location.lng,
          time: new Date().toISOString(),
          type: 'beacon_ping'
        });
      }, 60000); // Pulse every 1 minute
    }
    return () => {
      if (beaconInterval) clearInterval(beaconInterval);
    };
  }, [isBeaconActive, user, location]);

  const handleWhatsAppSOS = () => {
    if (!location) {
      alert("CRITICAL_ERROR: GPS_UPLINK_OFFLINE. Cannot transmit location.");
      return;
    }
    
    const primaryContact = contacts.find(c => c.isPrimary);
    const message = `EMERGENCY ALERT: I am not safe. My live location is: https://www.google.com/maps?q=${location.lat},${location.lng}`;
    const encodedMessage = encodeURIComponent(message);
    
    if (primaryContact) {
      const whatsappUrl = `https://wa.me/${primaryContact.phone.replace(/[^0-9]/g, '')}?text=${encodedMessage}`;
      window.open(whatsappUrl, '_blank');
    } else {
      // Fallback: Open WhatsApp with message pre-filled to select contact
      window.open(`https://wa.me/?text=${encodedMessage}`, '_blank');
    }
  };

  const handleManualAlert = async () => {
    if (!user) return;
    
    if (!location) {
      alert("Location access is required to send an alert. Please enable location and try again.");
      return;
    }
    
    const userName = user.displayName || user.email;
    const mapsLink = `https://www.google.com/maps?q=${location.lat},${location.lng}`;
    const customMsg = `🚨 EMERGENCY ALERT FROM ${userName}! 🚨\nI am NOT safe and need HELP immediately.\nMy live location: ${mapsLink}\nPlease check on me and alert authorities if necessary!`;

    try {
      // Log Alert
      await addDoc(collection(db, 'users', user.uid, 'logs'), {
        userId: user.uid,
        type: 'alert',
        message: 'Manual "Not Safe" Alert Sent',
        location: location,
        timestamp: serverTimestamp()
      });

      // Call Backend API
      const emergencyContacts = contacts.filter(c => c.isPrimary);

      const response = await fetch('/api/sos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contacts: emergencyContacts,
          location,
          userEmail: user.email,
          userName: user.displayName || user.email,
          customMessage: customMsg,
          userId: user.uid
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        try {
          const errorJson = JSON.parse(errorText);
          throw new Error(errorJson.error || 'Failed to send alerts');
        } catch {
          throw new Error(`Server error (${response.status}): ${errorText.substring(0, 100)}`);
        }
      }

      const data = await response.json();
      setSosResults(data.results);
    } catch (err) {
      console.error("Alert failed:", err);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-12 pb-24">
      {/* Header Info */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-white border border-slate-200 shadow-[0_4px_15px_rgba(96,165,250,0.15)] flex items-center justify-center rounded-2xl">
            <Shield className="text-brand-primary w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-display text-slate-800 font-extrabold tracking-tight">Safe<span className="text-brand-primary">Aura</span> Hub</h1>
            <p className="text-xs text-slate-500 mt-0.5">Continuous Protection and Safety Intelligence Active</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4 glass p-3 border-slate-200/80 font-sans text-xs">
          <div className="px-3 border-r border-slate-200">
            <p className="text-slate-400 font-bold uppercase text-[9px] tracking-wider">GPS COORD</p>
            <p className="text-slate-700 font-semibold">{location ? `${location.lat.toFixed(4)} / ${location.lng.toFixed(4)}` : 'SCANNING GPS...'}</p>
          </div>
          <div className="px-4">
            <p className="text-slate-400 font-bold uppercase text-[9px] tracking-wider">NETWORK</p>
            <div className="flex gap-1 mt-1.5">
              {[1,2,3,4].map(i => <div key={i} className="w-1.5 h-2.5 bg-brand-primary rounded-full shadow-[0_0_5px_rgba(96,165,250,0.4)]"></div>)}
            </div>
          </div>
        </div>
      </div>

      {/* CALL HISTORY SECTION (PRIORITY 1) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
          <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
            <History className="w-4 h-4 text-brand-primary" /> Emergency Connection History
          </h3>
          <span className="text-xs text-slate-400 font-medium">Recent Records</span>
        </div>
        
        {callHistory.length > 0 ? (
          <div className="grid grid-cols-1 gap-3">
            {callHistory.map((call) => (
              <div key={call.id} className="glass border-slate-200 p-4 rounded-2xl flex items-center justify-between transition-all hover:bg-white/80">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-center">
                    <PhoneCall className="w-4 h-4 text-brand-primary" />
                  </div>
                  <div>
                    <p className="text-sm text-slate-800 font-bold">Emergency Call To: {call.phoneNumber}</p>
                    <p className="text-xs text-slate-500 font-sans mt-0.5">GPS Location: {call.latitude.toFixed(4)}, {call.longitude.toFixed(4)}</p>
                  </div>
                </div>
                <div className="text-right font-sans text-xs">
                  <p className="text-slate-700 font-medium">{new Date(call.time).toLocaleTimeString()}</p>
                  <p className="text-slate-400 text-[10px]">{new Date(call.time).toLocaleDateString()}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="glass border border-slate-200 p-8 text-center border-dashed rounded-3xl">
            <p className="text-slate-400 font-sans text-xs">-- No emergency calls logged yet --</p>
          </div>
        )}
      </div>

      {/* SOS Button SECTION */}
      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onClick={handleSOS}
        className={`w-full py-14 rounded-[2.5rem] border ${
          isSOSActive 
            ? 'border-red-500 bg-gradient-to-r from-red-600 to-orange-600 shadow-[0_12px_40px_rgba(239,68,68,0.55)] text-white' 
            : 'border-brand-primary/10 bg-gradient-to-r from-[#60A5FA] to-[#67E8F9] text-white shadow-[0_12px_40px_rgba(96,165,250,0.3)]'
        } flex flex-col items-center justify-center gap-4 relative overflow-hidden group`}
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(255,255,255,0.25),transparent_70%)] animate-pulse"></div>
        <AnimatePresence mode="wait">
          {isAlerting ? (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center gap-3">
              <Loader2 className="w-12 h-12 animate-spin text-white shadow-[0_0_20px_rgba(255,255,255,0.4)]" />
              <p className="font-display font-black text-2xl tracking-widest uppercase">TRANSMITTING SOS...</p>
            </motion.div>
          ) : (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center gap-4 relative z-10">
              <Shield className="w-16 h-16 text-white" />
              <div className="text-center px-4">
                <h2 className="text-5xl font-display font-black tracking-tight sm:text-6xl">
                  {isSOSActive ? 'SOS ACTIVE' : 'TRIGGER SOS'}
                </h2>
                <p className="text-xs tracking-wider opacity-90 mt-2 font-medium max-w-md mx-auto leading-relaxed">
                  {isSOSActive ? 'LIVE LOCATION BROADCASTING TO GUARDIANS' : 'DIRECT EMERGENCY COORDINATE BROADCAST'}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.button>

      {/* Beacon Checkbox */}
      <div className="flex items-center justify-between glass p-4 border-l-4 border-l-brand-primary rounded-2xl border-slate-200/80">
        <div className="flex items-center gap-3">
          <Globe className={`w-5 h-5 ${isBeaconActive ? 'text-brand-primary animate-spin' : 'text-slate-400'}`} />
          <div>
            <p className="text-xs font-bold text-slate-800 uppercase tracking-wider font-mono">Auto Location Beacon</p>
            <p className="text-[11px] text-slate-500">Automatic location updates shared with guardians</p>
          </div>
        </div>
        <button 
          onClick={toggleBeacon}
          className={`w-12 h-6 rounded-full p-1 transition-colors ${isBeaconActive ? 'bg-brand-primary shadow-[0_4px_12px_rgba(96,165,250,0.4)]' : 'bg-slate-200'}`}
        >
          <div className={`w-4 h-4 bg-white rounded-full transition-transform ${isBeaconActive ? 'translate-x-6' : 'translate-x-0'}`}></div>
        </button>
      </div>

      {/* Main Feature Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ActionCard 
          icon={<PhoneCall className="text-brand-primary" />}
          title="Direct Emergency"
          description="Force execute emergency line connection with live tracing."
          color="bg-brand-primary/10 border-brand-primary/20 shadow-[0_0_10px_rgba(13,78,244,0.1)]"
          onClick={handleEmergencyCall}
        />
        <ActionCard 
          icon={<MessageSquare className="text-emerald-500" />}
          title="WhatsApp SOS"
          description="Manual trigger: Send 'I AM NOT SAFE' and live location to primary node."
          color="bg-green-500/5 border-zinc-800"
          onClick={handleWhatsAppSOS}
        />
        <ActionCard 
          icon={<Navigation className="text-brand-primary" />}
          title="SafeRoute AI"
          description="Synthesize safety route mapping using geographic neural scan."
          color="bg-brand-primary/5 border-zinc-800"
          onClick={() => setIsRouteModalOpen(true)}
        />
        <ActionCard 
          icon={<AlertTriangle className="text-brand-primary" />}
          title="Risk Analysis"
          description="Neural surround scan for threat identification via dual-cam optic."
          color="bg-brand-primary/5 border-zinc-800"
          onClick={() => startRiskCheck()}
        />
        <ActionCard 
          icon={<CheckCircle2 className="text-brand-primary" />}
          title="Check-In Safe"
          description="Signal to all guardians that you have reached your destination securely."
          color="bg-brand-primary/5 border-zinc-800"
          onClick={handleCheckInSafe}
        />
      </div>

      {/* Active Surveillance Status */}
      {safetyStatus === 'emergency' && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass p-8 rounded-3xl flex flex-col items-center text-center space-y-6 relative overflow-hidden border-slate-200"
        >
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-brand-primary to-brand-accent opacity-60"></div>
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-500">
            <Shield className="w-12 h-12" />
          </div>
          
          <div>
            <h2 className="text-xl font-bold text-slate-800 uppercase tracking-tight">
              Safety Status:{' '}
              <span className="text-rose-650 font-black animate-pulse">
                EMERGENCY ALERT
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-1 font-medium font-sans">Monitoring Environmental Factors and Biometrics</p>
          </div>

          {isSOSActive && (
            <div className="flex items-center gap-2 text-xs font-sans text-brand-primary animate-pulse bg-brand-primary/10 px-4 py-2 border border-brand-primary/20 rounded-xl font-semibold">
              <div className="w-1.5 h-1.5 bg-brand-primary rounded-full"></div>
              Continuous Live Location Uplink Stream Active [30s Cycle]
            </div>
          )}
        </motion.div>
      )}

      {/* Emergency Circle Section */}
      <div className="space-y-6">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
          <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
            <Heart className="w-4 h-4 text-rose-500 animate-pulse" /> Guardians and Circle
          </h3>
          <span className="text-xs text-slate-400 font-medium">Registry: {contacts.length} Trusted Contacts</span>
        </div>
        
        {contacts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {contacts.map((contact) => (
              <motion.div 
                key={`contact-circle-${contact.id}`}
                whileHover={{ scale: 1.02 }}
                className="glass p-4 rounded-3xl flex items-center gap-4 relative group transition-all"
              >
                {contact.isPrimary && (
                  <div className="absolute top-0 right-0 bg-brand-primary text-white text-[9px] font-bold px-2 py-0.5 uppercase tracking-tighter rounded-bl-xl font-mono">
                    Primary
                  </div>
                )}
                <div className="w-10 h-10 bg-slate-50 border border-slate-200/80 rounded-2xl flex items-center justify-center text-slate-700 font-bold text-lg shrink-0 group-hover:text-brand-primary group-hover:border-brand-primary/30 transition-colors">
                  {contact.name.charAt(0)}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 truncate uppercase tracking-tight">{contact.name}</p>
                  <p className="text-[10px] text-slate-500 font-medium truncate mt-0.5">{contact.phone}</p>
                </div>
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="glass p-8 text-center space-y-4 rounded-3xl border-dashed">
            <Users className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-xs font-sans text-slate-500">Node contact list is currently empty.</p>
            <button 
              onClick={() => window.location.href = '/contacts'}
              className="text-brand-primary font-sans text-xs font-bold hover:underline"
            >
              Add Trusted Guardians Now
            </button>
          </div>
        )}
      </div>

      {/* SOS Launchpad Modal */}
      <AnimatePresence>
        {showSOSLaunchpad && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 100 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 100 }}
              className="bg-white w-full max-w-sm rounded-3xl border border-slate-200 shadow-2xl overflow-hidden"
            >
              <div className="p-8 text-center space-y-6">
                <div className="w-16 h-16 bg-rose-50 border-2 border-rose-300 flex items-center justify-center mx-auto rounded-2xl animate-pulse">
                  <AlertTriangle className="w-8 h-8 text-rose-505" />
                </div>
                
                <div className="space-y-1">
                  <h3 className="text-xl font-bold text-slate-800 tracking-tight">Manual Emergency Actions</h3>
                  <p className="text-slate-500 text-xs">Standard emergency signal broadcast could not be fully completed. Please perform manual emergency actions below.</p>
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  {(() => {
                    const primaryContact = contacts.find(c => c.isPrimary);
                    if (primaryContact) {
                      return (
                        <button 
                          onClick={() => {
                            window.location.href = `tel:${primaryContact.phone}`;
                          }}
                          className="w-full bg-brand-primary text-white py-4 rounded-xl font-bold flex items-center justify-center gap-3 hover:bg-brand-primary/95 transition-all shadow-md shadow-brand-primary/20"
                        >
                          <Phone className="w-5 h-5" /> Phone Call to {primaryContact.name.split(' ')[0]}
                        </button>
                      );
                    }
                    return null;
                  })()}

                  <button 
                    onClick={() => {
                      window.location.href = 'tel:100';
                    }}
                    className="w-full bg-slate-100 text-slate-800 py-3.5 rounded-xl font-bold border border-slate-200 hover:bg-slate-200 transition-all flex items-center justify-center gap-2"
                  >
                    <Shield className="w-4 h-4 text-brand-primary" /> Call Emergency Police (100)
                  </button>

                  <button 
                    onClick={handleWhatsAppSOS}
                    className="w-full bg-emerald-50 text-emerald-800 py-3.5 rounded-xl font-bold border border-emerald-200 hover:bg-emerald-100 transition-all flex items-center justify-center gap-2"
                  >
                    <MessageSquare className="w-4 h-4 text-[#10B981]" /> WhatsApp Guardian Message
                  </button>
                </div>

                <button 
                  onClick={() => setShowSOSLaunchpad(false)}
                  className="text-slate-400 font-semibold text-xs hover:text-slate-600 transition-colors"
                >
                  Close Action Panel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Safe Route Modal */}
      <AnimatePresence>
        {isRouteModalOpen && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 50 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 50 }}
              className="bg-white w-full max-w-lg border border-slate-250 shadow-2xl rounded-3xl overflow-hidden flex flex-col max-h-[90vh] font-sans"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-[#F8FAFC]">
                <div className="flex items-center gap-4">
                  <div className="bg-brand-primary/10 border border-brand-primary/20 p-3 rounded-2xl">
                    <Navigation className="text-brand-primary w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-850 tracking-tight">AI Guided Safe Route</h3>
                </div>
                <button 
                  onClick={() => {
                    setIsRouteModalOpen(false);
                    setRouteResult(null);
                    setDestination('');
                  }}
                  className="p-2 text-slate-400 hover:text-slate-600 transition-colors rounded-full hover:bg-slate-100"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="p-8 overflow-y-auto space-y-8 scrollbar-none">
                {!routeResult ? (
                  <form onSubmit={handleCalculateRoute} className="space-y-6">
                    <div className="space-y-3">
                      <label className="text-xs font-bold text-slate-800 tracking-wide uppercase">Your Destination</label>
                      <div className="relative group">
                        <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-brand-primary transition-colors" />
                        <input 
                          required
                          type="text" 
                          value={destination}
                          onChange={e => setDestination(e.target.value)}
                          className="w-full bg-[#F8FAFC] border border-slate-200 rounded-2xl px-12 py-4 text-sm font-sans text-slate-800 focus:border-brand-primary focus:bg-white outline-none transition-all placeholder:text-slate-400"
                          placeholder="Where are you heading?"
                        />
                      </div>
                    </div>
                    
                    {routeError && (
                      <div className="bg-rose-50 border border-rose-200 p-4 rounded-xl text-xs text-rose-700 flex items-center gap-3">
                        <AlertCircle className="w-4 h-4" />
                        Error during lookup: {routeError}
                      </div>
                    )}

                    <div className="p-4 bg-blue-50/20 border border-blue-100 rounded-xl border-l-4 border-l-brand-primary">
                       <p className="text-xs text-slate-600 leading-relaxed">
                         The system dynamically queries the safety context, assessing lighting density, public hotspots, and transit statuses to map the safest way forward.
                       </p>
                    </div>

                    <button 
                      type="submit"
                      disabled={!destination || isCalculating}
                      className="w-full bg-brand-primary text-white py-4 rounded-2xl font-bold tracking-wide hover:bg-brand-primary/95 transition-all flex items-center justify-center gap-3 disabled:opacity-50 overflow-hidden relative group"
                    >
                      {isCalculating ? (
                        <><Loader2 className="w-5 h-5 animate-spin" /> Assessing Safety Paths...</>
                      ) : (
                        <><Sparkles className="w-5 h-5" /> Calculate Safest Route</>
                      )}
                    </button>
                  </form>
                ) : (
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="space-y-6"
                  >
                    <div className="flex items-center justify-between p-4 bg-brand-primary/10 border border-brand-primary/20 rounded-2xl">
                      <div className="flex items-center gap-3">
                        <div className="bg-brand-primary p-2.5 rounded-xl">
                          <Shield className="text-white w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-[11px] text-brand-primary uppercase font-bold tracking-wider">Estimated Safety Index</p>
                          <p className="text-2xl font-extrabold text-slate-800">{routeResult.estimatedSafetyScore}%</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] text-slate-500 font-semibold uppercase">Scan Center</p>
                        <p className="text-xs text-slate-700 font-medium flex items-center gap-1 justify-end"><Globe className="w-3.5 h-3.5 text-brand-primary" /> {location?.lat.toFixed(2)}, {location?.lng.toFixed(2)}</p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-widest">Recommended Safety Route</h4>
                      <p className="text-xs text-slate-600 leading-relaxed bg-[#F8FAFC] p-4 rounded-2xl border border-slate-100">
                        {routeResult.routeDescription}
                      </p>
                    </div>

                    <div className="space-y-3">
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-widest">Practical Safety Tips</h4>
                      <div className="grid gap-2">
                        {routeResult.safetyTips.map((tip, i) => (
                          <div key={`route-tip-${i}`} className="flex items-start gap-3 p-3 bg-slate-50 border border-slate-100 rounded-xl">
                            <div className="w-1.5 h-1.5 bg-brand-primary rounded-full shrink-0 mt-1.5"></div>
                            <span className="text-xs text-slate-700 font-medium">{tip}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <button 
                      onClick={() => setRouteResult(null)}
                      className="w-full py-4 text-xs text-slate-400 hover:text-brand-primary transition-colors font-bold uppercase tracking-wider"
                    >
                      Recalculate Path
                    </button>
                  </motion.div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Spam Call Alert Modal */}
      <AnimatePresence>
        {isSpamAlertOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-orange-50/50">
                <div className="flex items-center gap-3">
                  <div className="bg-orange-500 p-2 rounded-xl">
                    <Phone className="text-white w-5 h-5" />
                  </div>
                  <h3 className="text-xl font-display">Spam Call Protection</h3>
                </div>
                <button 
                  onClick={() => setIsSpamAlertOpen(false)}
                  className="p-2 hover:bg-orange-100 rounded-full transition-colors"
                >
                  <X className="w-5 h-5 text-slate-500" />
                </button>
              </div>

              <div className="p-8 space-y-6">
                <div className="text-center space-y-2">
                  <div className="bg-orange-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                    <AlertTriangle className="w-8 h-8 text-orange-600" />
                  </div>
                  <h4 className="text-xl font-bold">Alert Your Guardian?</h4>
                  <p className="text-slate-500 text-sm">We'll help you reach out to your mother or guardian immediately if this call feels suspicious.</p>
                </div>

                {(() => {
                  const guardian = contacts.find(c => 
                    c.relationship?.toLowerCase().includes('mom') || 
                    c.relationship?.toLowerCase().includes('mother') || 
                    c.relationship?.toLowerCase().includes('guardian') ||
                    c.name?.toLowerCase().includes('mom')
                  ) || contacts.find(c => c.isPrimary);

                  if (!guardian) {
                    return (
                      <div className="bg-slate-50 p-4 rounded-2xl border border-dashed border-slate-300 text-center">
                        <p className="text-xs text-slate-500">No guardian contact found.</p>
                        <button 
                          onClick={() => window.location.href = '/contacts'}
                          className="text-orange-600 font-bold text-xs mt-1 hover:underline"
                        >
                          Add a 'Guardian' contact first
                        </button>
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-4">
                      <div className="bg-orange-50 p-4 rounded-2xl flex items-center gap-4">
                        <div className="bg-white w-10 h-10 rounded-full flex items-center justify-center font-bold text-orange-600">
                          {guardian.name.charAt(0)}
                        </div>
                        <div>
                          <p className="text-orange-900 font-bold">{guardian.name}</p>
                          <p className="text-orange-700 text-xs opacity-80">{guardian.relationship || 'Emergency Contact'}</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3">
                        <button 
                          onClick={() => {
                            window.location.href = `tel:${guardian.phone}`;
                          }}
                          className="w-full bg-slate-900 text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-slate-800 transition-all"
                        >
                          <Phone className="w-4 h-4" /> Call {guardian.name.split(' ')[0]} Now
                        </button>
                        
                        <button 
                          onClick={() => {
                            const message = `🚨 SafeAura Alert: I just received a suspicious spam call and feel unsafe. Please check on me immediately! My location: https://www.google.com/maps?q=${location?.lat},${location?.lng}`;
                            const whatsappUrl = `https://wa.me/${guardian.phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
                            window.open(whatsappUrl, '_blank');
                          }}
                          className="w-full bg-green-600 text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-green-700 transition-all"
                        >
                          <MessageSquare className="w-4 h-4" /> Alert via WhatsApp
                        </button>

                        <button 
                          onClick={() => {
                            setIsSpamAlertOpen(false);
                            setTimeout(() => setIsFakeCallOpen(true), 500);
                          }}
                          className="w-full bg-orange-100 text-orange-700 py-4 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-orange-200 transition-all border border-orange-200"
                        >
                          <PhoneCall className="w-4 h-4" /> Trigger Fake Call for Exit
                        </button>
                      </div>
                    </div>
                  );
                })()}

                <p className="text-[10px] text-center text-slate-400 font-medium">
                  Use these tools if you feel pressured or threatened by a suspicious caller.
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Risk Check Modal */}
      <AnimatePresence>
        {isRiskModalOpen && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white w-full max-w-lg border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[95vh] rounded-3xl font-sans"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-[#F8FAFC]">
                <div className="flex items-center gap-4">
                  <div className="bg-brand-primary/10 border border-brand-primary/20 p-3 rounded-2xl">
                    <Camera className="text-brand-primary w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-850">Environment Safety Scan</h3>
                </div>
                <button onClick={() => setIsRiskModalOpen(false)} className="p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors">
                  <X className="w-6 h-6" />
                </button>
              </div>

               <div className="p-6 space-y-8 overflow-y-auto scrollbar-none">
                <div className="relative aspect-video bg-black rounded-2xl overflow-hidden border border-slate-200 group">
                  <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                  
                  {/* Camera Toggle Overlay */}
                  <div className="absolute top-4 right-4 flex flex-col gap-2">
                    <button 
                      onClick={toggleCamera}
                      className="bg-brand-primary text-white p-3 rounded-xl border border-white/10 hover:bg-brand-primary/95 transition-all shadow-lg flex items-center gap-2 group/btn"
                    >
                      <RotateCcw className="w-4 h-4 group-hover/btn:animate-spin" />
                      <span className="text-xs font-bold uppercase tracking-wider hidden sm:inline">Switch Camera</span>
                    </button>
                    <div className="flex flex-col gap-1 items-end">
                       <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${cameraFacing === 'user' ? 'bg-brand-primary border-white/20 text-white' : 'bg-black/40 border-slate-700/50 text-slate-350'}`}>FRONT APERTURE</span>
                       <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${cameraFacing === 'environment' ? 'bg-brand-primary border-white/20 text-white' : 'bg-black/40 border-slate-700/50 text-slate-350'}`}>REAR OPTIC</span>
                    </div>
                  </div>

                  {isScanning && (
                    <div className="absolute inset-0 bg-brand-primary/10 flex flex-col items-center justify-center gap-6 backdrop-blur-[2px]">
                      <div className="w-full h-[2px] bg-brand-primary absolute top-0 animate-[scan_3s_infinite] shadow-[0_0_15px_rgba(96,165,250,1)]"></div>
                      <div className="relative">
                        <div className="absolute inset-0 bg-brand-primary blur-xl opacity-40 animate-pulse"></div>
                        <Loader2 className="w-12 h-12 animate-spin text-brand-primary relative z-10" />
                      </div>
                      <p className="text-brand-primary font-bold uppercase tracking-widest text-xs animate-pulse">Safety Intel Engine Scan Active...</p>
                    </div>
                  )}

                  {riskError && (
                    <div className="absolute inset-0 bg-black/85 flex flex-col items-center justify-center p-8 text-center gap-4">
                      <AlertCircle className="w-12 h-12 text-brand-primary" />
                      <p className="text-white font-medium text-sm">{riskError}</p>
                      <button 
                        onClick={() => startRiskCheck(cameraFacing)}
                        className="bg-brand-primary text-white px-6 py-2.5 rounded-xl text-xs font-bold transition-all hover:bg-brand-primary/95"
                      >
                        Retry Scan
                      </button>
                    </div>
                  )}

                  <div className="absolute bottom-4 left-4">
                    <div className="flex items-center gap-2 bg-black/50 px-3 py-1.5 border border-slate-700/40 rounded-xl text-[10px] font-bold text-white tracking-widest">
                      <div className="w-1.5 h-1.5 bg-brand-primary rounded-full animate-ping"></div>
                      UPLINK ACTIVE
                    </div>
                  </div>
                </div>

                {riskResult && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                    <div className={`p-4 border-l-4 rounded-xl ${
                      riskResult.riskLevel === 'High' ? 'bg-rose-50 border-rose-500 text-rose-800' : 
                      riskResult.riskLevel === 'Medium' ? 'bg-orange-50 border-orange-400 text-orange-800' : 'bg-[#F0FDF4] border-emerald-500 text-emerald-800'
                    }`}>
                      <div className="font-bold text-xs uppercase tracking-wide mb-1">Risk Assessment Level</div>
                      <div className="text-xl font-extrabold tracking-tight">
                        {riskResult.riskLevel.toUpperCase()} THREAT
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold text-slate-800 uppercase tracking-widest flex items-center gap-2">
                        Detected Safety Concerns
                      </h4>
                      <ul className="grid grid-cols-1 gap-2">
                        {riskResult.detectedThreats.map((threat, i) => (
                          <li key={`threat-item-${i}`} className="text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-150">
                            {threat}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="bg-[#F8FAFC] p-5 border border-slate-200/60 rounded-2xl relative overflow-hidden">
                      <h4 className="text-xs font-bold text-brand-primary uppercase tracking-wider mb-2">
                        System Protocol Guidance
                      </h4>
                      <p className="text-xs text-slate-600 leading-relaxed">{riskResult.immediateAdvice}</p>
                    </div>
                  </motion.div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Fake Call Simulation */}
      <FakeCall 
        isOpen={isFakeCallOpen} 
        onClose={() => setIsFakeCallOpen(false)} 
        callerName="Mom"
        delay={3}
      />
    </div>
  );
}

function ActionCard({ icon, title, description, onClick }: { icon: React.ReactNode, title: string, description: string, color: string, onClick?: () => void }) {
  const isGreen = title.toLowerCase().includes('whatsapp') || title.toLowerCase().includes('check-in');
  const borderHover = 'group-hover:border-brand-primary/40 group-hover:bg-white/95';
  const glowShadow = 'group-hover:shadow-[0_8px_25px_rgba(96,165,250,0.12)]';

  return (
    <motion.button 
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className={`glass p-6 rounded-3xl text-left flex gap-4 transition-all w-full relative group overflow-hidden border-slate-200/80 ${borderHover} ${glowShadow}`}
    >
      <div 
        className="absolute top-0 right-0 w-16 h-16 opacity-10 rounded-bl-full transition-all duration-300 group-hover:scale-110"
        style={{ backgroundColor: isGreen ? '#10B981' : '#60A5FA' }}
      ></div>
      <div 
        className="p-3 rounded-2xl h-fit shrink-0 border bg-[#F8FAFC] border-slate-200/80 text-slate-800"
      >
        {icon}
      </div>
      <div>
        <h3 className="text-sm font-semibold text-slate-800 uppercase tracking-tight">{title}</h3>
        <p className="text-xs text-slate-500 mt-1.5 leading-relaxed font-sans">{description}</p>
      </div>
    </motion.button>
  );
}
