import { useState, useEffect } from 'react';
import { Plus, User, Phone, Trash2, Heart, ShieldCheck, Loader2, Activity, CheckCircle2, AlertCircle, Edit2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { auth, db, collection, addDoc, query, onSnapshot, deleteDoc, doc, updateDoc, serverTimestamp, handleFirestoreError, OperationType, onAuthStateChanged } from '../firebase';

interface Contact {
  id: string;
  name: string;
  phone: string;
  relationship: string;
  isPrimary?: boolean;
}

export default function Contacts() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [formData, setFormData] = useState({ name: '', phone: '', relationship: '', isPrimary: true });
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  
  const [currentUser, setCurrentUser] = useState<any>(auth.currentUser);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Sync with auth changes
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
    });
    return unsub;
  }, []);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast(null);
    }, 4000);
  };

  useEffect(() => {
    if (!currentUser) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const q = query(collection(db, 'users', currentUser.uid, 'contacts'));
    const unsub = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Contact[];
      setContacts(list);
      setIsLoading(false);
    }, (err) => {
      console.error("Firestore Loading Error:", err);
      handleFirestoreError(err, OperationType.LIST, `users/${currentUser.uid}/contacts`);
      setIsLoading(false);
    });

    return () => unsub();
  }, [currentUser?.uid]);

  const resetForm = () => {
    setFormData({ name: '', phone: '', relationship: '', isPrimary: true });
    setEditingContact(null);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const toggleAddForm = () => {
    if (isAdding) {
      resetForm();
      setIsAdding(false);
    } else {
      resetForm();
      setIsAdding(true);
    }
  };

  const startEditing = (contact: Contact) => {
    setEditingContact(contact);
    setFormData({
      name: contact.name,
      phone: contact.phone,
      relationship: contact.relationship,
      isPrimary: !!contact.isPrimary
    });
    setIsAdding(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      showToast('error', "Authentication missing. Please log in.");
      return;
    }
    if (isSaving) return;

    setErrorMsg(null);
    setSuccessMsg(null);

    const nameVal = formData.name.trim();
    const phoneVal = formData.phone.trim();
    const relationshipVal = formData.relationship.trim();

    // 1. Validate fields are not empty
    if (!nameVal) {
      setErrorMsg("Contact Name is required.");
      showToast('error', "Name field cannot be empty.");
      return;
    }
    if (!phoneVal) {
      setErrorMsg("Phone Number is required.");
      showToast('error', "Phone field cannot be empty.");
      return;
    }
    if (!relationshipVal) {
      setErrorMsg("Relationship is required.");
      showToast('error', "Relationship field cannot be empty.");
      return;
    }

    // 2. Validate the phone number and format to +91 format
    let cleaned = phoneVal.replace(/[^\+0-9]/g, '');
    
    // Strip leading local zero if present for 11 digit numbers
    if (cleaned.startsWith('0') && cleaned.length === 11) {
      cleaned = cleaned.substring(1);
    }

    let formattedPhone = '';

    if (/^\+91[0-9]{10}$/.test(cleaned)) {
      formattedPhone = cleaned;
    } else if (/^91[0-9]{10}$/.test(cleaned)) {
      formattedPhone = `+${cleaned}`;
    } else if (/^[0-9]{10}$/.test(cleaned)) {
      formattedPhone = `+91${cleaned}`;
    } else {
      setErrorMsg("Phone number must be a 10-digit number or formatted start with +91 (e.g., +91 98765 43210).");
      showToast('error', "Invalid phone number format.");
      return;
    }

    // 3. Prevent duplicate phone numbers (excluding the contact we are currently editing)
    const isDuplicate = contacts.some(c => {
      if (editingContact && c.id === editingContact.id) return false;

      const extCleaned = c.phone.replace(/[^\+0-9]/g, '');
      let extFormatted = extCleaned;
      if (/^[0-9]{10}$/.test(extCleaned)) {
        extFormatted = `+91${extCleaned}`;
      } else if (/^91[0-9]{10}$/.test(extCleaned)) {
        extFormatted = `+${extCleaned}`;
      }
      return extFormatted === formattedPhone;
    });

    if (isDuplicate) {
      setErrorMsg("A contact with this phone number already exists.");
      showToast('error', "Duplicate phone number entered.");
      return;
    }

    setIsSaving(true);

    try {
      // 4. If this is marked as Primary SOS, revoke primary status from any previous primary contact
      if (formData.isPrimary) {
        const otherPrimaries = contacts.filter(c => c.isPrimary && (editingContact ? c.id !== editingContact.id : true));
        for (const p of otherPrimaries) {
          await updateDoc(doc(db, 'users', currentUser.uid, 'contacts', p.id), {
            isPrimary: false
          });
        }
      }

      if (editingContact) {
        // UPDATE EXISTING CONTACT
        await updateDoc(doc(db, 'users', currentUser.uid, 'contacts', editingContact.id), {
          name: nameVal,
          phone: formattedPhone,
          relationship: relationshipVal,
          isPrimary: formData.isPrimary
        });
        showToast('success', "Emergency Contact Updated.");
        setSuccessMsg("Emergency Contact Updated Successfully");
      } else {
        // SAVE NEW CONTACT
        await addDoc(collection(db, 'users', currentUser.uid, 'contacts'), {
          userId: currentUser.uid,
          name: nameVal,
          phone: formattedPhone,
          relationship: relationshipVal,
          isPrimary: formData.isPrimary,
          createdAt: serverTimestamp()
        });
        showToast('success', "Emergency Contact Saved!");
        setSuccessMsg("Emergency Contact Saved Successfully");
      }

      resetForm();
      setTimeout(() => {
        setIsAdding(false);
      }, 1500);
    } catch (err: any) {
      console.error(err);
      setErrorMsg("Failed to save emergency contact. Please try again.");
      showToast('error', "Failed to save emergency contact.");
    } finally {
      setIsSaving(false);
    }
  };

  const togglePrimary = async (contact: Contact) => {
    if (!currentUser) return;
    try {
      const nextValue = !contact.isPrimary;
      if (nextValue) {
        // Enforce single primary check
        const otherPrimaries = contacts.filter(c => c.isPrimary && c.id !== contact.id);
        for (const p of otherPrimaries) {
          await updateDoc(doc(db, 'users', currentUser.uid, 'contacts', p.id), {
            isPrimary: false
          });
        }
      }
      await updateDoc(doc(db, 'users', currentUser.uid, 'contacts', contact.id), {
        isPrimary: nextValue
      });
      showToast('success', `${contact.name} primary status changed.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${currentUser.uid}/contacts/${contact.id}`);
      showToast('error', "Failed to update primary status.");
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!currentUser) return;
    try {
      await deleteDoc(doc(db, 'users', currentUser.uid, 'contacts', id));
      showToast('success', `${name} removed from emergency contacts.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${currentUser.uid}/contacts/${id}`);
      showToast('error', "Failed to delete contact.");
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-12 relative">
      
      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className="fixed bottom-6 right-6 z-50 pointer-events-none"
          >
            <div className={`p-4 rounded-2xl shadow-xl border flex items-center gap-3 backdrop-blur-md pointer-events-auto max-w-sm ${
              toast.type === 'success' 
                ? 'bg-emerald-50/95 border-emerald-200 text-emerald-850' 
                : 'bg-rose-50/95 border-rose-200 text-rose-850'
            }`}>
              {toast.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
              ) : (
                <AlertCircle className="w-5 h-5 text-rose-500 shrink-0" />
              )}
              <p className="text-xs font-bold leading-tight font-sans text-slate-800">{toast.message}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-slate-200 pb-6">
        <div>
          <h2 className="text-3xl font-display text-slate-800 font-extrabold tracking-tight">Trusted Guardians</h2>
          <p className="text-xs text-slate-500 mt-1 uppercase tracking-wider font-semibold">Your primary emergency contacts & responders</p>
        </div>
        <button 
          onClick={toggleAddForm}
          className="bg-brand-primary text-white px-6 py-3 rounded-xl font-display font-bold tracking-wider hover:bg-brand-primary/95 transition-all flex items-center gap-3 shadow-md cursor-pointer"
        >
          {isAdding ? 'Cancel' : <><Plus className="w-5 h-5 text-white" /> Add Emergency Contact</>}
        </button>
      </div>

      <AnimatePresence>
        {isAdding && (
          <motion.form 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            onSubmit={handleAdd}
            className="glass p-8 rounded-3xl space-y-6 overflow-hidden relative shadow-md border-slate-200/80"
          >
            <div className="absolute top-0 right-0 w-16 h-16 bg-brand-primary/5 rounded-bl-full pointer-events-none"></div>
            
            <div className="flex items-center justify-between">
              <h3 className="font-sans font-bold text-lg text-slate-8 tracking-tight">
                {editingContact ? "Edit Emergency Contact" : "Add Emergency Contact"}
              </h3>
              {editingContact && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-semibold text-brand-primary hover:underline cursor-pointer"
                >
                  Reset / Add New
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Contact Name</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                    <User className="w-4 h-4" />
                  </span>
                  <input 
                    required
                    type="text" 
                    value={formData.name}
                    onChange={e => setFormData({...formData, name: e.target.value})}
                    className="w-full bg-[#F8FAFC] border border-slate-200 pl-10 pr-4 py-3 text-slate-800 font-sans rounded-xl text-sm focus:border-brand-primary focus:bg-white outline-none transition-all placeholder:text-slate-400"
                    placeholder="Jane Doe"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Phone Number</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                    <Phone className="w-4 h-4" />
                  </span>
                  <input 
                    required
                    type="tel" 
                    value={formData.phone}
                    onChange={e => setFormData({...formData, phone: e.target.value})}
                    className="w-full bg-[#F8FAFC] border border-slate-200 pl-10 pr-4 py-3 text-slate-800 font-sans rounded-xl text-sm focus:border-brand-primary focus:bg-white outline-none transition-all placeholder:text-slate-400"
                    placeholder="10 digits or starting with +91"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Relationship</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                    <Heart className="w-4 h-4" />
                  </span>
                  <input 
                    required
                    type="text" 
                    value={formData.relationship}
                    onChange={e => setFormData({...formData, relationship: e.target.value})}
                    className="w-full bg-[#F8FAFC] border border-slate-200 pl-10 pr-4 py-3 text-slate-800 font-sans rounded-xl text-sm focus:border-brand-primary focus:bg-white outline-none transition-all placeholder:text-slate-400"
                    placeholder="Mother, Spouse, Sister, etc."
                  />
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-3 bg-[#F8FAFC] p-4 rounded-xl border border-slate-200/60">
              <input 
                type="checkbox" 
                id="isPrimary"
                checked={formData.isPrimary}
                onChange={e => setFormData({...formData, isPrimary: e.target.checked})}
                className="w-4 h-4 rounded border-slate-300 bg-white text-brand-primary focus:ring-offset-0 focus:ring-brand-primary cursor-pointer"
              />
              <label htmlFor="isPrimary" className="text-xs font-semibold text-slate-600 cursor-pointer">
                Mark as Primary SOS Contact (will receive direct panic alerts and pulses first)
              </label>
            </div>

            {errorMsg && (
              <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold flex items-center gap-2">
                <span className="w-1.5 h-1.5 bg-rose-500 rounded-full animate-pulse"></span>
                {errorMsg}
              </div>
            )}

            {successMsg && (
              <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
                {successMsg}
              </div>
            )}

            <button 
              type="submit"
              disabled={isSaving}
              className={`w-full py-4 rounded-xl font-sans font-bold shadow-md transition-all border flex items-center justify-center gap-2 ${
                isSaving
                  ? 'bg-slate-100 text-slate-400 cursor-not-allowed border-slate-200'
                  : 'bg-brand-primary text-white hover:bg-brand-primary/95 cursor-pointer border-brand-primary hover:shadow-lg'
              }`}
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
                  Saving...
                </>
              ) : (
                editingContact ? "Update Emergency Contact" : "Save Emergency Contact"
              )}
            </button>
          </motion.form>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {isLoading ? (
          <div className="col-span-full flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
          </div>
        ) : contacts.length === 0 ? (
          <div className="col-span-full glass border-dashed rounded-3xl p-16 text-center space-y-4 border-slate-200">
            <div className="w-16 h-16 bg-slate-50 border border-slate-100 rounded-full flex items-center justify-center mx-auto">
              <Activity className="text-brand-primary w-8 h-8 animate-pulse" />
            </div>
            <div>
              <h3 className="text-xl text-slate-800 font-bold">No contacts added yet</h3>
              <p className="text-xs text-slate-500 mt-2 font-medium">Add at least one trusted recipient to enable background SOS alerts and beacon pulses.</p>
            </div>
          </div>
        ) : (
          contacts.map((contact) => (
            <motion.div 
              key={contact.id}
              layout
              whileHover={{ scale: 1.01 }}
              className="glass p-6 rounded-3xl flex items-center justify-between group transition-all relative overflow-hidden shadow-sm border-slate-200/80"
            >
              {contact.isPrimary && (
                <div className="absolute top-0 right-0 bg-brand-primary w-1.5 h-full opacity-80"></div>
              )}
              <div className="flex items-center gap-6">
                <div className={`w-12 h-12 rounded-full flex items-center justify-center border ${contact.isPrimary ? 'border-brand-primary bg-brand-primary/10 text-brand-primary shadow-[0_0_10px_rgba(96,165,250,0.15)]' : 'border-slate-200 bg-slate-50 text-slate-500'}`}>
                  <User className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <h3 className="font-sans font-bold text-base text-slate-800 leading-tight">{contact.name}</h3>
                    {contact.isPrimary && (
                      <span className="text-[10px] font-sans font-bold text-white bg-brand-primary px-2 py-0.5 rounded-full uppercase tracking-wider shadow-sm animate-pulse-subtle">
                        Primary SOS
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col gap-0.5 mt-1.5 text-slate-500 text-xs font-semibold font-sans">
                    <span className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-slate-400 inline" /> {contact.phone}</span>
                    {contact.relationship && (
                      <span className="flex items-center gap-1.5"><Heart className="w-3.5 h-3.5 text-slate-400 inline" /> {contact.relationship}</span>
                    )}
                  </div>
                </div>
              </div>
              
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => startEditing(contact)}
                  className="p-2 rounded-xl border border-slate-200/80 text-slate-400 hover:border-brand-primary hover:text-brand-primary hover:bg-slate-50 transition-all cursor-pointer"
                  title="Edit Contact"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button 
                  onClick={() => togglePrimary(contact)}
                  className={`p-2 rounded-xl border transition-all cursor-pointer ${contact.isPrimary ? 'border-brand-primary/20 bg-brand-primary/10 text-brand-primary shadow-sm' : 'border-slate-200/80 text-slate-400 hover:border-brand-primary hover:text-brand-primary hover:bg-slate-50'}`}
                  title={contact.isPrimary ? "Revoke SOS Status" : "Authorize SOS Status"}
                >
                  <ShieldCheck className="w-4 h-4" />
                </button>
                <button 
                  onClick={() => handleDelete(contact.id, contact.name)}
                  className="p-2 rounded-xl border border-slate-200/80 text-slate-400 hover:border-rose-300 hover:text-rose-500 hover:bg-rose-50/50 transition-all cursor-pointer"
                  title="Delete Contact"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
}
