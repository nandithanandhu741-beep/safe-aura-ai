import { useState, useEffect } from 'react';
import { auth, onAuthStateChanged, User } from './firebase';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import Chatbot from './components/Chatbot';
import Contacts from './components/Contacts';
import Settings from './components/Settings';
import Tracking from './components/Tracking';
import Login from './components/Login';
import Signup from './components/Signup';
import { Loader2, Shield } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('safety');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(prev => {
        if (prev?.uid === currentUser?.uid && prev?.email === currentUser?.email && prev?.displayName === currentUser?.displayName) {
          return prev;
        }
        return currentUser;
      });
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-50 font-sans">
        <div className="flex flex-col items-center gap-6">
          <div className="relative">
            <div className="absolute inset-0 bg-brand-primary/10 blur-2xl animate-pulse"></div>
            <div className="relative bg-white border border-slate-200 rounded-3xl p-8 shadow-[0_12px_35px_rgba(96,165,250,0.12)]">
              <Shield className="w-12 h-12 text-brand-primary animate-bounce" />
            </div>
          </div>
          <div className="text-center space-y-2">
            <p className="text-slate-800 font-bold tracking-tight text-xl">Loading SafeAura</p>
            <div className="flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-brand-primary" />
              <p className="text-slate-500 text-xs font-medium">Preparing your secure dashboard...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route 
          path="/login" 
          element={!user ? <Login /> : <Navigate to="/" replace />} 
        />
        <Route 
          path="/signup" 
          element={!user ? <Signup /> : <Navigate to="/" replace />} 
        />

        {/* Protected Routes */}
        <Route 
          path="/*" 
          element={
            user ? (
              <Layout activeTab={activeTab} setActiveTab={setActiveTab}>
                <Routes>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/chat" element={<Chatbot />} />
                  <Route path="/contacts" element={<Contacts />} />
                  <Route path="/tracking" element={<Tracking />} />
                  <Route path="/settings" element={<Settings />} />
                </Routes>
              </Layout>
            ) : (
              <Navigate to="/login" replace />
            )
          } 
        />
      </Routes>
    </BrowserRouter>
  );
}
