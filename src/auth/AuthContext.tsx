import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail, updatePassword, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, firebaseReady } from '../firebase/config';
import type { AppUser } from '../types';
interface AuthState { user: User | null; profile: AppUser | null; loading: boolean; error: string; login: (e: string, p: string) => Promise<void>; logout: () => Promise<void>; resetPassword: (e: string) => Promise<void>; changePassword: (p: string) => Promise<void>; }
const Ctx = createContext<AuthState>({ user: null, profile: null, loading: true, error: '', login: async () => {}, logout: async () => {}, resetPassword: async () => {}, changePassword: async () => {} });
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!firebaseReady) { setLoading(false); setError('إعداد Firebase غير مكتمل. انسخ .env.example إلى .env وأدخل بيانات مشروع Firebase.'); return; }
    return onAuthStateChanged(auth, async u => {
      setUser(u); setError('');
      if (!u) { setProfile(null); setLoading(false); return; }
      try {
        const snap = await getDoc(doc(db, 'users', u.uid));
        if (!snap.exists()) { setProfile(null); setError('لا يوجد ملف صلاحيات لهذا الحساب. تواصل مع مالك المنصة.'); }
        else {
          const data = snap.data() as AppUser;
          if (data.disabled) { setProfile(null); setError('هذا الحساب موقوف.'); await signOut(auth); }
          else setProfile({ ...data, uid: u.uid });
        }
      } catch { setError('تعذر تحميل صلاحيات الحساب.'); }
      setLoading(false);
    });
  }, []);
  const login = async (email: string, password: string) => { await signInWithEmailAndPassword(auth, email, password); };
  const logout = async () => { await signOut(auth); };
  const resetPassword = async (email: string) => { await sendPasswordResetEmail(auth, email); };
  const changePassword = async (password: string) => { if (auth.currentUser) await updatePassword(auth.currentUser, password); };
  return <Ctx.Provider value={{ user, profile, loading, error, login, logout, resetPassword, changePassword }}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);
