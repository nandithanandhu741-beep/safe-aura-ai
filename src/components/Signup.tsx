import { useState } from 'react';
import { Shield, Mail, Lock, User as UserIcon, Eye, EyeOff, Loader2, AlertCircle, ArrowRight, Phone, CheckCircle2 } from 'lucide-react';
import { motion } from 'motion/react';
import { Link, useNavigate } from 'react-router-dom';
import { auth, createUserWithEmailAndPassword, db, setDoc, doc, signInWithDemoMode } from '../firebase';
import CyberBackground from './CyberBackground';

export default function Signup() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [emailError, setEmailError] = useState('');
  const navigate = useNavigate();

  const validateEmail = (email: string) => {
    return /\S+@\S+\.\S+/.test(email);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setEmailError('');

    if (!name) {
      setError('Name required');
      return;
    }
    if (!validateEmail(email)) {
      setEmailError('Invalid email format');
      return;
    }
    if (!phone) {
      setError('Phone required');
      return;
    }
    if (password.length < 6) {
      setError('Password must be 6+ chars');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords mismatch');
      return;
    }

    setIsLoading(true);

    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user as any;

      // Note: If email verification is enabled, user may not be logged in yet or session may be null
      if (user) {
        await setDoc(doc(db, 'users', user.uid), {
          userId: user.uid,
          name,
          email,
          phone,
          createdAt: new Date().toISOString()
        });
      }

      navigate('/login', { state: { message: 'Registration initiated! Please check your email inbox (and Spam folder) to confirm your account, then sign in.' } });
    } catch (err: any) {
      console.error("Firebase Signup Error:", err);
      let message = err.message || 'Registration failed.';
      if (message.includes('User already registered')) {
        message = 'This email is already linked to an account.';
      }
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoSignup = async () => {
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
        <div className="mb-8 text-center">
          <motion.div 
            initial={{ y: -50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="inline-block mb-4 relative group"
          >
            <div className="absolute inset-0 bg-brand-primary/20 blur-3xl opacity-25 group-hover:opacity-40 transition-opacity"></div>
            <div className="w-20 h-20 bg-brand-primary rounded-3xl flex items-center justify-center relative z-10 shadow-[0_8px_30px_rgba(96,165,250,0.35)] hover:scale-105 transition-transform duration-300">
              <Shield className="text-white w-10 h-10 animate-pulse" />
            </div>
          </motion.div>
          
          <h1 className="text-4xl font-display font-black text-slate-800 tracking-tight mb-1">
            Create <span className="text-brand-primary">Account</span>
          </h1>
          <p className="text-xs font-mono text-slate-500 uppercase tracking-widest font-semibold">Join the SafeAura Protection Network</p>
        </div>

        <div className="glass p-8 rounded-3xl relative animate-fade-in">
          <div className="absolute bottom-0 left-0 w-32 h-32 bg-brand-primary/5 -mr-16 -mb-16 rounded-full pointer-events-none"></div>
          
          <form onSubmit={handleSubmit} className="space-y-4 relative z-10">
            <div className="grid grid-cols-1 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider font-mono">Full Name</label>
                <div className="relative group">
                  <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-brand-primary transition-colors" />
                  <input 
                    type="text" 
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-white/70 border border-slate-200/80 px-12 py-4 rounded-xl text-sm font-sans text-slate-800 focus:border-brand-primary focus:bg-white outline-none transition-all placeholder:text-slate-400"
                    placeholder="Jane Doe"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider font-mono">Email Address</label>
                <div className="relative group">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-brand-primary transition-colors" />
                  <input 
                    type="email" 
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={`w-full bg-white/70 border ${emailError ? 'border-rose-400' : 'border-slate-200/80'} px-12 py-4 rounded-xl text-sm font-sans text-slate-800 focus:border-brand-primary focus:bg-white outline-none transition-all placeholder:text-slate-400`}
                    placeholder="jane@email.com"
                  />
                </div>
                {emailError && <p className="text-xs text-rose-500 font-sans flex items-center gap-1 mt-1 font-semibold animate-pulse"><AlertCircle className="w-3.5 h-3.5" /> Error: {emailError}</p>}
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider font-mono">Mobile Number</label>
                <div className="relative group">
                  <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-brand-primary transition-colors" />
                  <input 
                     type="tel" 
                     required
                     value={phone}
                     onChange={(e) => setPhone(e.target.value)}
                     className="w-full bg-white/70 border border-slate-200/80 px-12 py-4 rounded-xl text-sm font-sans text-slate-800 focus:border-brand-primary focus:bg-white outline-none transition-all placeholder:text-slate-400"
                     placeholder="+1 (555) 000-0000"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider font-mono">Password</label>
                  <input 
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-white/70 border border-slate-200/80 px-4 py-4 rounded-xl text-sm font-sans text-slate-800 focus:border-brand-primary focus:bg-white outline-none transition-all placeholder:text-slate-400"
                    placeholder="••••••••"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider font-mono">Confirm</label>
                  <input 
                    type={showPassword ? "text" : "password"}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full bg-white/70 border border-slate-200/80 px-4 py-4 rounded-xl text-sm font-sans text-slate-800 focus:border-brand-primary focus:bg-white outline-none transition-all placeholder:text-slate-400"
                    placeholder="••••••••"
                  />
                </div>
              </div>
            </div>

            {error && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 p-4 rounded-xl font-sans text-xs flex items-center gap-2 font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{error}</span>
              </div>
            )}

            <button 
              type="submit"
              disabled={isLoading}
              className="w-full bg-brand-primary text-white py-4 rounded-xl font-display font-black text-sm tracking-widest hover:bg-brand-primary-muted transition-all active:scale-[0.99] flex items-center justify-center gap-3 disabled:opacity-50 shadow-[0_4px_20px_rgba(96,165,250,0.3)] overflow-hidden relative group mt-4 cursor-pointer"
            >
              <div className="absolute inset-0 bg-white/10 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-500 skew-x-[-20deg]"></div>
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin text-white" />
              ) : (
                <>SIGN UP <ArrowRight className="w-5 h-5 text-white" /></>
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
              onClick={handleDemoSignup}
              className="w-full bg-slate-800 hover:bg-slate-900 text-white py-3.5 rounded-xl font-display font-bold text-[12px] tracking-widest transition-all active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer shadow-[0_4px_12px_rgba(30,41,59,0.15)] focus:ring-2 focus:ring-slate-500"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ENTER VIA LOCAL DEMO MODE
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-200/80 text-center">
            <p className="text-slate-500 font-sans text-[11px] font-medium">
              ALREADY REGISTERED?{' '}
              <Link to="/login" className="text-brand-primary font-bold hover:underline">LOG IN</Link>
            </p>
          </div>
        </div>

        <p className="text-center text-slate-400 font-sans text-[10px] mt-8 font-medium">
          Secure, Encrypted and Trusted Protection // SafeAura
        </p>
      </motion.div>
    </div>
  );
}
