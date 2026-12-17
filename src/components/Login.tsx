import { useState, useEffect } from 'react';
import { Shield, Mail, Lock, Eye, EyeOff, Loader2, AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { motion } from 'motion/react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { auth, signInWithEmailAndPassword, signInWithDemoMode } from '../firebase';
import CyberBackground from './CyberBackground';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (location.state?.message) {
      setSuccessMessage(location.state.message);
      const timer = setTimeout(() => setSuccessMessage(''), 5000);
      return () => clearTimeout(timer);
    }
  }, [location]);

  const validateEmail = (email: string) => {
    return /\S+@\S+\.\S+/.test(email);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setEmailError('');

    if (!validateEmail(email)) {
      setEmailError('Invalid email format');
      return;
    }
    if (!password) {
      setError('Password required');
      return;
    }

    setIsLoading(true);

    try {
      await signInWithEmailAndPassword(auth, email, password);
      navigate('/');
    } catch (err: any) {
      console.error("Firebase Login Error:", err);
      let message = err.message || 'Access denied. Verify credentials.';
      
      if (message.includes('Invalid login credentials')) {
        message = 'Invalid email or password. Note: We have recently migrated to a real database; if you had an account previously, please sign up again to create a new one.';
      } else if (message.includes('Email not confirmed')) {
        message = 'Please confirm your email address before logging in. Check your inbox for a verification link.';
      }
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setIsLoading(true);
    setError('');
    try {
      await signInWithDemoMode();
      navigate('/');
    } catch (err: any) {
      console.error("Demo login fail:", err);
      setError('Bypass failed: ' + (err.message || 'Unknown error'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6 relative overflow-hidden font-sans">
      <CyberBackground />
      {/* Dynamic Background Elements */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden -z-10 pointer-events-none">
        <div className="scan-line" />
      </div>

      <motion.div 
         initial={{ opacity: 0, scale: 0.95, y: 30 }}
         animate={{ opacity: 1, scale: 1, y: 0 }}
         transition={{ type: 'spring', damping: 20 }}
         className="max-w-md w-full relative z-10"
      >
        <div className="mb-10 text-center">
          <motion.div 
            initial={{ y: -50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="inline-block mb-6 relative group"
          >
            <div className="absolute inset-0 bg-brand-primary/20 blur-3xl opacity-25 group-hover:opacity-40 transition-opacity"></div>
            <div className="w-20 h-20 bg-brand-primary rounded-3xl flex items-center justify-center relative z-10 shadow-[0_8px_30px_rgba(96,165,250,0.35)] hover:scale-105 transition-transform duration-300">
              <Shield className="text-white w-10 h-10 animate-pulse" />
            </div>
          </motion.div>
          
          <h1 className="text-5xl font-display font-black text-slate-800 tracking-tight mb-2 leading-none">
            Safe<span className="text-brand-primary">Aura</span>
          </h1>
          <p className="text-xs font-mono text-slate-500 uppercase tracking-widest mt-2 font-semibold">Women Safety & Empowerment App</p>
        </div>

        <div className="glass p-8 rounded-3xl relative">
          <div className="absolute top-0 right-0 w-32 h-32 bg-brand-primary/5 -mr-16 -mt-16 rounded-full pointer-events-none"></div>
          
          <form onSubmit={handleSubmit} className="space-y-6 relative z-10">
            <div className="space-y-3">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider font-mono">Email Address</label>
              <div className="relative group">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-brand-primary transition-colors" />
                <input 
                  type="email" 
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`w-full bg-white/70 border ${emailError ? 'border-rose-400' : 'border-slate-200/80'} px-12 py-4 rounded-xl text-sm font-sans text-slate-800 focus:border-brand-primary focus:bg-white outline-none transition-all placeholder:text-slate-400`}
                  placeholder="name@email.com"
                />
              </div>
              {emailError && <p className="text-xs text-rose-500 font-sans flex items-center gap-1 mt-1 font-semibold animate-pulse"><AlertCircle className="w-3.5 h-3.5" /> Error: {emailError}</p>}
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider font-mono">Password</label>
              </div>
              <div className="relative group">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-brand-primary transition-colors" />
                <input 
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`w-full bg-white/70 border ${error && !password ? 'border-rose-400' : 'border-slate-200/80'} px-12 py-4 rounded-xl text-sm font-sans text-slate-800 focus:border-brand-primary focus:bg-white outline-none transition-all placeholder:text-slate-400`}
                  placeholder="••••••••"
                />
                <button 
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-brand-primary"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {successMessage && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 p-4 rounded-xl font-sans text-xs flex items-center gap-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                {successMessage}
              </div>
            )}

            {error && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 p-4 rounded-xl font-sans text-xs flex items-center gap-3 font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{error}</span>
              </div>
            )}

            <button 
              type="submit"
              disabled={isLoading}
              className="w-full bg-brand-primary text-white py-4 rounded-xl font-display font-black text-sm tracking-widest hover:bg-brand-primary-muted transition-all active:scale-[0.99] flex items-center justify-center gap-3 disabled:opacity-50 shadow-[0_4px_20px_rgba(96,165,250,0.3)] overflow-hidden relative group cursor-pointer"
            >
              <div className="absolute inset-0 bg-white/10 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-500 skew-x-[-20deg]"></div>
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin text-white" />
              ) : (
                <>LOG IN <ArrowRight className="w-5 h-5 text-white" /></>
              )}
            </button>

            <div className="relative my-4 flex items-center justify-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200"></div>
              </div>
              <span className="relative px-3 bg-[#FCFDFE] text-[10px] font-bold text-slate-400 font-mono tracking-widest uppercase">OR QUICK BYPASS</span>
            </div>

            <button 
              type="button"
              onClick={handleDemoLogin}
              className="w-full bg-slate-800 hover:bg-slate-900 text-white py-3.5 rounded-xl font-display font-bold text-[12px] tracking-widest transition-all active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer shadow-[0_4px_12px_rgba(30,41,59,0.15)] focus:ring-2 focus:ring-slate-500"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ENTER VIA LOCAL DEMO MODE
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-slate-200/80 text-center">
            <p className="text-slate-500 font-sans text-[11px] font-medium">
              NEW TO SAFEAURA?{' '}
              <Link to="/signup" className="text-brand-primary font-bold hover:underline">CREATE AN ACCOUNT</Link>
            </p>
          </div>
        </div>

        <p className="text-center text-slate-400 font-sans text-[10px] mt-12 font-medium">
          SafeAura Protection &copy; 2026 // Warm, Empowered & Always Connected
        </p>
      </motion.div>
    </div>
  );
}
