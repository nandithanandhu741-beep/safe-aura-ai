import React, { useState, useEffect, useRef } from 'react';
import { Phone, PhoneOff, User, Mic, Grid, Volume2, Plus, Video, Radio } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { generateDecoyDialogue } from '../services/geminiService';

interface FakeCallProps {
  isOpen: boolean;
  onClose: () => void;
  callerName?: string;
  delay?: number; // seconds
}

export default function FakeCall({ isOpen, onClose, callerName = "Mom", delay = 0 }: FakeCallProps) {
  const [status, setStatus] = useState<'waiting' | 'ringing' | 'active'>('waiting');
  const [timer, setTimer] = useState(0);
  const [script, setScript] = useState<string[]>([]);
  const [currentLine, setCurrentLine] = useState(0);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const speechRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    if (isOpen) {
      // Pre-generate script when call is triggered
      generateDecoyDialogue(callerName).then(data => {
        setScript(data.script);
      });

      if (delay > 0) {
        setStatus('waiting');
        const t = setTimeout(() => setStatus('ringing'), delay * 1000);
        return () => clearTimeout(t);
      } else {
        setStatus('ringing');
      }
    } else {
      setStatus('waiting');
      setTimer(0);
      setScript([]);
      setCurrentLine(0);
      window.speechSynthesis.cancel();
    }
  }, [isOpen, delay, callerName]);

  useEffect(() => {
    let interval: any;
    if (status === 'active') {
      interval = setInterval(() => setTimer(prev => prev + 1), 1000);
      
      // Start speaking the first line after a small delay
      const initialDelay = setTimeout(() => {
        speakNextLine();
      }, 1500);

      return () => {
        clearInterval(interval);
        clearTimeout(initialDelay);
      };
    }
    return () => clearInterval(interval);
  }, [status]);

  const speakNextLine = () => {
    if (currentLine >= script.length) return;

    window.speechSynthesis.cancel();
    const text = script[currentLine];
    const utterance = new SpeechSynthesisUtterance(text);
    
    // Choose a natural sounding voice if available
    const voices = window.speechSynthesis.getVoices();
    const preferredVoice = voices.find(v => v.name.includes('Female') || v.name.includes('Google')) || voices[0];
    if (preferredVoice) utterance.voice = preferredVoice;
    
    utterance.rate = 0.9; // Slightly slower for clarity
    utterance.pitch = 1.0;
    
    utterance.onstart = () => setIsAiSpeaking(true);
    utterance.onend = () => {
      setIsAiSpeaking(false);
      setCurrentLine(prev => prev + 1);
      // Wait a bit for user to respond before next line (simulated)
      if (currentLine + 1 < script.length) {
        setTimeout(speakNextLine, 4000);
      }
    };

    speechRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  };

  const formatTime = (s: number) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (!isOpen || status === 'waiting') return null;

  return (
    <AnimatePresence>
      <motion.div 
        initial={{ y: '100%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '100%', opacity: 0 }}
        className="fixed inset-0 z-[100] bg-cyber-black text-white flex flex-col items-center justify-between py-20 px-6 font-mono"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_10%,rgba(13,78,244,0.05),transparent_70%)]"></div>
        
        {isAiSpeaking && (
          <div className="absolute top-10 flex items-center gap-3 bg-brand-primary/10 px-6 py-2 border border-brand-primary/30 primary-glow">
            <Radio className="w-4 h-4 text-brand-primary animate-pulse" />
            <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-brand-primary">NEURAL_VOICE_UPLINK</span>
          </div>
        )}

        <div className="text-center space-y-8 relative z-10">
          <div className="relative">
            <div className="w-32 h-32 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mx-auto relative overflow-hidden group shadow-[0_0_45px_rgba(168,85,247,0.2)]">
              <User className="w-16 h-16 text-zinc-400 group-hover:text-brand-primary transition-colors duration-300" />
              <div className="absolute inset-0 bg-brand-primary/5 opacity-0 group-hover:opacity-100 transition-opacity"></div>
            </div>
            <div className="absolute -bottom-2 right-1/2 translate-x-1/2 bg-brand-primary p-2 border-2 border-cyber-black rounded-full shadow-[0_0_20px_rgba(168,85,247,0.4)]">
              <Phone className="w-4 h-4 text-white" />
            </div>
          </div>
          <div>
            <h2 className="text-4xl font-display font-black tracking-tighter uppercase italic">{callerName}</h2>
            <div className="flex items-center justify-center gap-3 mt-4">
              <div className="w-2 h-2 bg-emerald-500 rounded-full animate-ping"></div>
              <p className="text-zinc-500 font-mono text-[10px] uppercase tracking-[0.4em]">
                {status === 'ringing' ? 'INCOMING_PROTOCOL' : `SESSION_TIME: ${formatTime(timer)}`}
              </p>
            </div>
          </div>
        </div>

        {status === 'ringing' ? (
          <div className="w-full max-w-sm flex justify-around items-center relative z-10">
            <motion.button 
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={onClose}
              className="flex flex-col items-center gap-4"
            >
              <div className="bg-red-950/30 border-2 border-red-500/50 p-8 hover:bg-red-600 rounded-full transition-all text-red-500 hover:text-white shadow-[0_0_30px_rgba(239,68,68,0.3)]">
                <PhoneOff className="w-10 h-10" />
              </div>
              <span className="text-[10px] font-black uppercase tracking-[0.3em] text-red-400 italic">TERMINATE</span>
            </motion.button>
            <motion.button 
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => setStatus('active')}
              className="flex flex-col items-center gap-4"
            >
              <div className="bg-emerald-950/30 border-2 border-emerald-500/50 p-8 hover:bg-emerald-600 rounded-full transition-all text-emerald-500 hover:text-white shadow-[0_0_30px_rgba(16,185,129,0.3)]">
                <Phone className="w-10 h-10 animate-pulse" />
              </div>
              <span className="text-[10px] font-black uppercase tracking-[0.3em] text-emerald-400 italic underline">INITIALIZE</span>
            </motion.button>
          </div>
        ) : (
          <div className="w-full flex flex-col items-center gap-16 relative z-10">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-8">
              <CallAction icon={<Mic />} label="VOICE_MUTE" />
              <CallAction icon={<Grid />} label="KEYPAD_IN" />
              <CallAction icon={<Volume2 />} label="AMP_SYSTEM" />
              <CallAction 
                icon={<Radio className={isAiSpeaking ? "text-emerald-500" : ""} />} 
                label={isAiSpeaking ? "NEURAL_ACTIVE" : "REQ_SUPPORT"} 
                onClick={() => {
                  if (!isAiSpeaking && currentLine < script.length) {
                    speakNextLine();
                  }
                }}
              />
              <CallAction icon={<Video />} label="OPTIC_UP" />
              <CallAction icon={<Plus />} label="MERGE_NODE" />
            </div>
            
            <motion.button 
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={onClose}
              className="bg-red-600 p-8 border-2 border-red-500/50 rounded-full shadow-[0_0_35px_rgba(239,68,68,0.5)] hover:bg-red-700 transition-all cursor-pointer"
            >
              <PhoneOff className="w-10 h-10 text-white" />
            </motion.button>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}

function CallAction({ icon, label, onClick }: { icon: React.ReactNode, label: string, onClick?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 group">
      <button 
        onClick={onClick}
        className="bg-zinc-900 border border-zinc-800 p-5 group-hover:border-brand-primary group-hover:bg-brand-primary/5 transition-all"
      >
        {React.isValidElement(icon) && React.cloneElement(icon as React.ReactElement<any>, { className: 'w-6 h-6 text-zinc-400 group-hover:text-brand-primary transition-colors' })}
      </button>
      <span className="text-[9px] font-bold text-zinc-600 tracking-[0.2em] group-hover:text-zinc-400 transition-colors uppercase">{label}</span>
    </div>
  );
}
