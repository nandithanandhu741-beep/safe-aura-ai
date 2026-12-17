import { useState, useEffect, useRef } from 'react';
import { Send, Bot, User, Sparkles, Loader2, Shield, AlertTriangle, Trash2, Phone, AlertCircle, LifeBuoy, MapPin, CheckCircle2, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { auth, db, collection, query, onSnapshot, onAuthStateChanged } from '../firebase';
import { getSafetyAdvice } from '../services/geminiService';
import Markdown from 'react-markdown';
import { useNavigate } from 'react-router-dom';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

interface Contact {
  id: string;
  name: string;
  phone: string;
  relationship: string;
  isPrimary?: boolean;
}

// Emergency keywords to trigger warning banner and active safety state
const EMERGENCY_KEYWORDS = [
  'help',
  'emergency',
  'danger',
  'attack',
  'accident',
  'fire',
  'robbery',
  'kidnapped',
  'sos',
  'unsafe',
  'police',
  'hurt',
  'bleeding',
  'heart attack'
];

export default function Chatbot() {
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isEmergencyDetected, setIsEmergencyDetected] = useState(false);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [sosStatus, setSosStatus] = useState<{ loading: boolean; success?: boolean; error?: string } | null>(null);
  
  const [currentUser, setCurrentUser] = useState<any>(auth.currentUser);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Quick prompt templates for safety guidance
  const QUICK_PROMPTS = [
    { label: "🚑 First Aid Guide", prompt: "Explain intermediate first aid instructions for a deep cut or severe fracture." },
    { label: "🎒 Earthquake Rescue", prompt: "What are the immediate survival drills and preparedness checklist for major earthquakes?" },
    { label: "🔒 Street Smart Tips", prompt: "Give me actionable walking safety recommendations for transit stations at night." },
    { label: "🔥 Fire Safety Guide", prompt: "What are the active fire escape protocols and emergency preparedness guidance for residential buildings?" }
  ];

  // Sync auth state changes
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
    });
    return unsub;
  }, []);

  // Request high-precision location on load to handle location-based safety assistance
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude
          });
        },
        (error) => {
          console.warn("Location permissions not accessed or granted for chatbot:", error);
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    }
  }, []);

  // Fetch emergency contacts to display during emergencies
  useEffect(() => {
    if (!currentUser) return;
    const q = query(collection(db, 'users', currentUser.uid, 'contacts'));
    const unsub = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Contact[];
      setContacts(list);
    }, (err) => {
      console.error("Failed to load emergency contacts in active stream:", err);
    });
    return unsub;
  }, [currentUser?.uid]);

  // Load chat history from LocalStorage depending on user ID
  useEffect(() => {
    const uid = currentUser?.uid || 'guest';
    const localMsgs = localStorage.getItem(`safeaura_chat_history_${uid}`);
    if (localMsgs) {
      try {
        const parsed = JSON.parse(localMsgs);
        setMessages(parsed);
        
        // Scan prior message contents to see if an emergency was actively triggered previously
        const hasTriggerWord = parsed.some((m: Message) => 
          m.role === 'user' && scanForEmergencyKeywords(m.content)
        );
        if (hasTriggerWord) {
          setIsEmergencyDetected(true);
        }
      } catch (e) {
        console.error("Local history corrupt; resetting chatbot stream:", e);
        setMessages([]);
      }
    } else {
      setMessages([]);
    }
    setSosStatus(null);
  }, [currentUser?.uid]);

  // Clean up and completely wipe local storage chat history when navigating away, closing the tab, or unloading the chatbot
  useEffect(() => {
    const handlePurgeHistory = () => {
      const uid = auth.currentUser?.uid || 'guest';
      localStorage.removeItem(`safeaura_chat_history_guest`);
      localStorage.removeItem(`safeaura_chat_history_${uid}`);
    };

    // Register tab/window closing listeners to destroy the chat session securely
    window.addEventListener('beforeunload', handlePurgeHistory);
    window.addEventListener('unload', handlePurgeHistory);

    return () => {
      handlePurgeHistory();
      window.removeEventListener('beforeunload', handlePurgeHistory);
      window.removeEventListener('unload', handlePurgeHistory);
    };
  }, []);

  // Handle automatic scrolling to the latest message card
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  // Scan input or message content for emergency keywords
  const scanForEmergencyKeywords = (text: string): boolean => {
    const cleanText = text.toLowerCase();
    return EMERGENCY_KEYWORDS.some(word => {
      const regex = new RegExp(`\\b${word}\\b|${word}`, 'i');
      return regex.test(cleanText);
    });
  };

  // Helper to persist current active message array to LocalStorage
  const persistChatHistory = (newMsgs: Message[]) => {
    const uid = currentUser?.uid || 'guest';
    localStorage.setItem(`safeaura_chat_history_${uid}`, JSON.stringify(newMsgs));
  };

  const handleSend = async (e: React.FormEvent, customText?: string) => {
    if (e) e.preventDefault();
    
    const messageContent = (customText || input).trim();
    if (!messageContent || isLoading) return;

    // Reset input field or selection details
    if (!customText) setInput('');

    // Instant validation of emergency keywords
    const isEmergency = scanForEmergencyKeywords(messageContent);
    if (isEmergency) {
      setIsEmergencyDetected(true);
    }

    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMessage: Message = {
      id: 'msg_user_' + Date.now(),
      role: 'user',
      content: messageContent,
      timestamp
    };

    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    persistChatHistory(updatedMessages);

    setIsLoading(true);

    try {
      // Retain formatted history block to feed Gemini context properly
      const formattedHistory = updatedMessages.slice(0, -1).map(m => ({
        role: m.role,
        content: m.content
      }));

      // Query our backend proxy
      const aiResponseText = await getSafetyAdvice(messageContent, formattedHistory);

      const aiResponse: Message = {
        id: 'msg_ai_' + Date.now(),
        role: 'assistant',
        content: aiResponseText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      const finalMessages = [...updatedMessages, aiResponse];
      setMessages(finalMessages);
      persistChatHistory(finalMessages);

    } catch (err: any) {
      console.error("Chatbot query failure:", err);
      const errorMessage: Message = {
        id: 'msg_err_' + Date.now(),
        role: 'assistant',
        content: `🚨 **System Alert**: ${err.message || "We encountered a network interruption connecting to the SafeAura Threat Intelligence engine. Please check your network or try again soon."}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      const finalErrMessages = [...updatedMessages, errorMessage];
      setMessages(finalErrMessages);
      persistChatHistory(finalErrMessages);
    } finally {
      setIsLoading(false);
    }
  };

  // Clear Chat history safely
  const handleClearHistory = () => {
    if (window.confirm("Are you sure you want to completely erase your chat safety log? This action is non-reversible.")) {
      setMessages([]);
      setIsEmergencyDetected(false);
      setSosStatus(null);
      const uid = currentUser?.uid || 'guest';
      localStorage.removeItem(`safeaura_chat_history_${uid}`);
    }
  };

  // Close chat completely and redirect to dashboard, erasing session state/storage
  const handleCloseChat = () => {
    setMessages([]);
    setIsEmergencyDetected(false);
    setSosStatus(null);
    const uid = currentUser?.uid || 'guest';
    localStorage.removeItem(`safeaura_chat_history_${uid}`);
    navigate('/');
  };

  // Launch a real active Twilio backend SOS trigger
  const triggerActiveSOS = async () => {
    if (!currentUser) return;
    setSosStatus({ loading: true });

    try {
      const response = await fetch('/api/sos', {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contacts: contacts.length > 0 ? contacts : [
            { name: "Emergency Dispatch", phone: "911", relationship: "Police" }
          ],
          location: userLocation,
          userEmail: currentUser.email,
          userName: currentUser.displayName,
          userId: currentUser.uid
        })
      });

      const resData = await response.json();
      if (!response.ok) {
        throw new Error(resData.error || "Failed to trigger SOS beacons.");
      }

      setSosStatus({ loading: false, success: true });
    } catch (err: any) {
      console.error("Twilio SOS crash inside Chatbot:", err);
      setSosStatus({ loading: false, error: err.message || "Backend proxy unavailable." });
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-6rem)] max-w-4xl mx-auto p-2 md:p-6 font-sans relative">
      
      {/* 1. Dynamic Header with state indicators */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-5 mb-5 shrink-0">
        <div className="flex items-center gap-3.5">
          <div className="bg-brand-primary p-2.5 rounded-2xl shadow-[0_4px_15px_rgba(96,165,250,0.3)] text-white relative">
            <Bot className="w-6 h-6 shrink-0" />
            <span className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-emerald-500 rounded-full border-2 border-white animate-ping"></span>
            <span className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-emerald-500 rounded-full border-2 border-white"></span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-display font-black text-slate-800 uppercase tracking-tight">SafeAura AI Companion</h2>
              <span className="hidden sm:inline bg-emerald-50/80 border border-emerald-100 text-emerald-600 text-[9px] px-2 py-0.5 rounded-full uppercase tracking-wider font-bold">
                Threat-Engine Active
              </span>
            </div>
            <p className="text-[10px] text-slate-500 uppercase tracking-wider flex items-center gap-1.5 mt-0.5 font-bold">
              <Sparkles className="w-3.5 h-3.5 text-brand-primary" /> Uplink: SafeAura-Flash Vector Scan
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {messages.length > 0 && (
            <button
              onClick={handleClearHistory}
              className="p-2.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all flex items-center gap-1.5 text-xs font-semibold uppercase cursor-pointer"
              title="Erase History"
            >
              <Trash2 className="w-4 h-4" />
              <span className="hidden sm:inline">Clear Log</span>
            </button>
          )}

          <button
            onClick={handleCloseChat}
            className="p-2.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl border border-slate-200/60 bg-white shadow-sm transition-all flex items-center gap-1.5 text-xs font-bold uppercase cursor-pointer"
            title="Close Chat"
          >
            <X className="w-4 h-4 text-slate-500" />
            <span>Close</span>
          </button>
        </div>
      </div>

      {/* 2. Critical Emergency Alert Banner */}
      <AnimatePresence>
        {isEmergencyDetected && (
          <motion.div
            initial={{ opacity: 0, y: -15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="mb-5 shrink-0"
          >
            <div className="relative overflow-hidden bg-rose-500 text-white rounded-3xl p-5 md:p-6 shadow-[0_12px_35px_rgba(244,63,94,0.35)] border border-rose-450">
              {/* background vector effects */}
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full translate-x-10 -translate-y-10"></div>
              
              <div className="flex flex-col md:flex-row gap-5 items-start md:items-center justify-between relative z-10">
                <div className="flex gap-4 items-start">
                  <div className="bg-white/10 p-3 rounded-2xl animate-pulse text-white shrink-0">
                    <AlertTriangle className="w-6 h-6 shrink-0" />
                  </div>
                  <div>
                    <h3 className="font-display font-black text-white text-base uppercase tracking-tight flex items-center gap-2">
                      Critical Event Warning Match
                    </h3>
                    <p className="text-rose-50 text-xs mt-1 leading-relaxed max-w-xl font-medium">
                      Based on safety active words scanned, emergency threat guides are armed. Ensure physical protection immediately, stay in well-lit areas, or deploy local panic beacons.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row w-full md:w-auto gap-3 shrink-0">
                  <button
                    onClick={triggerActiveSOS}
                    disabled={sosStatus?.loading}
                    className="w-full sm:w-auto bg-white text-rose-600 px-5 py-3 rounded-xl font-sans font-black text-xs uppercase tracking-wider hover:bg-neutral-50 transition-all flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
                  >
                    {sosStatus?.loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-rose-500" /> Connecting Beacons...
                      </>
                    ) : (
                      <>
                        <LifeBuoy className="w-4 h-4 text-rose-500" /> Launch SOS Beacons
                      </>
                    )}
                  </button>

                  <button
                    onClick={() => setIsEmergencyDetected(false)}
                    className="w-full sm:w-auto bg-rose-600 hover:bg-rose-700 text-rose-100 border border-rose-400 px-4 py-3 rounded-xl font-sans font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center cursor-pointer"
                  >
                    Clear Alert
                  </button>
                </div>
              </div>

              {/* SOS execution status panel */}
              {sosStatus && (
                <div className="mt-4 pt-4 border-t border-white/20 text-xs font-sans">
                  {sosStatus.loading && (
                    <p className="text-white/80 animate-pulse flex items-center gap-2 font-bold uppercase tracking-wide">
                      ⚡ Accessing Twilio gateway & routing live SMS alerts + synthetic safety calls to your guardians...
                    </p>
                  )}
                  {sosStatus.success && (
                    <div className="bg-emerald-500/30 border border-emerald-400/20 p-3 rounded-xl flex items-center gap-2 animate-bounce-subtle text-white font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-100" />
                      SOS Panic Beacons Executed Successfully! Your active Twilio contacts have been called and messaged.
                    </div>
                  )}
                  {sosStatus.error && (
                    <div className="bg-amber-500/20 border border-amber-405/20 p-3 rounded-xl text-amber-100 font-semibold leading-relaxed">
                      ⚠️ Could not broadcast Twilio beacons: {sosStatus.error}. Check Settings to verify account SID limits or trigger local alert.
                    </div>
                  )}
                </div>
              )}

              {/* Dynamic Emergency Contacts Listing inside the Alert Section */}
              {contacts.length > 0 && (
                <div className="mt-4 pt-4 border-t border-white/10">
                  <p className="text-[10px] uppercase font-bold tracking-wider text-rose-100 flex items-center gap-1 mb-2">
                    <User className="w-3 h-3 text-rose-100" /> Active Emergency Contacts on File
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    {contacts.map((c) => (
                      <div
                        key={c.id}
                        className="bg-white/10 border border-white/5 px-3 py-1.5 rounded-xl text-[11px] flex items-center gap-2 text-rose-50"
                      >
                        <span className="font-bold">{c.name}</span>
                        <span className="opacity-60 text-[9px] font-mono">({c.phone})</span>
                        {c.isPrimary && (
                          <span className="bg-white text-rose-600 text-[7px] font-bold uppercase tracking-tight px-1 rounded">
                            Primary
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3. Messages Canvas List Area */}
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto space-y-6 pr-2 mb-4 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent custom-scroll-panel"
      >
        {messages.length === 0 && !isLoading && (
          <div className="h-full flex flex-col items-center justify-center text-center p-8 space-y-6 select-none my-auto">
            <div className="bg-brand-primary/10 border border-brand-primary/15 p-8 rounded-3xl shadow-[0_8px_30px_rgba(96,165,250,0.06)] relative">
              <Shield className="w-12 h-12 text-brand-primary animate-pulse" />
              <div className="absolute top-1 right-1 w-2.5 h-2.5 bg-emerald-500 rounded-full border border-white"></div>
            </div>
            <div className="max-w-md">
              <h3 className="font-display text-xl font-black text-slate-800 uppercase tracking-tight">SafeAura Intel Connected</h3>
              <p className="text-xs font-sans text-slate-500 mt-2.5 leading-relaxed font-semibold">
                Consult with our specialized AI Safety Sentinel. Ask anything regarding personal security, first-aid instructions, disaster response tactics, travel protection check-ins, or voice a concern.
              </p>
            </div>
            
            {/* Quick Action prompts display */}
            <div className="w-full max-w-lg pt-4">
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mb-3.5">Suggested Safety Consults</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {QUICK_PROMPTS.map((qp, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSend(null as any, qp.prompt)}
                    className="p-3 bg-white text-left text-[11px] font-sans font-bold border border-slate-200/80 rounded-2xl hover:border-brand-primary text-slate-650 hover:text-brand-primary hover:bg-[#F8FAFC] transition-all cursor-pointer shadow-sm text-ellipsis overflow-hidden"
                  >
                    {qp.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <AnimatePresence initial={false}>
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`max-w-[85%] p-5 rounded-3xl relative ${
                msg.role === 'user' 
                  ? 'bg-brand-primary border border-brand-primary/25 text-white shadow-[0_4px_15px_rgba(96,165,250,0.22)] rounded-tr-none' 
                  : 'bg-white border border-slate-200/80 shadow-sm text-slate-800 rounded-tl-none'
              }`}>
                <div className={`flex items-center justify-between gap-4 mb-2.5 text-[9px] uppercase font-black tracking-[0.1em] ${
                  msg.role === 'user' ? 'text-white/80' : 'text-slate-500'
                }`}>
                  <div className="flex items-center gap-1.5 font-bold">
                    {msg.role === 'user' ? <User className="w-3.5 h-3.5 text-white" /> : <Bot className="w-3.5 h-3.5 text-brand-primary" />}
                    {msg.role === 'user' ? 'AUTHENTICATED USER' : 'SAFEAURA SENTINEL'}
                  </div>
                  <div className="text-[8px] font-semibold opacity-60 font-mono">
                    {msg.timestamp}
                  </div>
                </div>

                {/* Markdown text wrapper */}
                <div className={`prose prose-sm max-w-none text-xs md:text-sm leading-relaxed prose-p:m-0 font-sans ${
                  msg.role === 'user' ? 'text-white font-semibold' : 'text-slate-700 font-medium'
                }`}>
                  <div className="markdown-body">
                    <Markdown>{msg.content}</Markdown>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Real-time Loading Typing Indicator */}
        {isLoading && (
          <motion.div 
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex justify-start"
          >
            <div className="bg-white border border-slate-200 p-4.5 rounded-2xl flex items-center gap-3 shadow-sm rounded-tl-none">
              <div className="flex gap-1 items-center shrink-0">
                <span className="w-2 h-2 bg-brand-primary rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                <span className="w-2 h-2 bg-brand-primary rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                <span className="w-2 h-2 bg-brand-primary rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
              </div>
              <span className="text-xs text-slate-500 font-bold tracking-tight">SafeAura is analyzing Safety Vectors...</span>
            </div>
          </motion.div>
        )}
      </div>

      {/* 4. Input Form area */}
      <div className="shrink-0 relative">
        <form onSubmit={handleSend} className="relative">
          <div className="absolute -top-1 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-slate-200 to-transparent"></div>
          <input
            required
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Consult safety protocols, ask first aid instruction, or voice danger..."
            className="w-full bg-[#F8FAFC]/90 border border-slate-200 p-4.5 pr-14 text-slate-800 rounded-3xl text-xs md:text-sm focus:outline-none focus:border-brand-primary focus:bg-white focus:ring-2 focus:ring-brand-primary/10 transition-all placeholder:text-slate-400 font-medium font-sans shadow-inner shrink-0"
          />
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 bg-brand-primary text-white p-2.5 rounded-2xl hover:bg-brand-primary/95 transition-colors disabled:opacity-30 cursor-pointer shadow-md inline-flex items-center justify-center border-none shrink-0"
            title="Send Message"
          >
            <Send className="w-4 h-4 text-white shrink-0" />
          </button>
        </form>

        <p className="text-[9px] text-center text-slate-400 font-semibold uppercase tracking-wider mt-2.5">
          Disclaimer: SafeAura is an intelligent guidance tool. For active live emergencies, call your local services (911/112/100) immediately.
        </p>
      </div>
    </div>
  );
}
