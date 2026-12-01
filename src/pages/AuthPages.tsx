import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Card, Field, Page } from '../components/ui';
export function LoginPage() {
  const { login, profile, error } = useAuth(); const nav = useNavigate();
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [msg, setMsg] = useState('');
  if (profile) return <Navigate to={profile.role === 'OWNER' ? '/owner' : '/restaurant'} replace />;
  return <div className="auth-wrap"><Card className="auth-card"><h1>مطعمي</h1><p className="muted">SHAHINO AI | RESTAURANT SOLUTIONS</p>
    {error && <div className="alert">{error}</div>}{msg && <div className="alert">{msg}</div>}
    <form onSubmit={async e => { e.preventDefault(); try { await login(email, password); nav('/'); } catch { setMsg('بيانات الدخول غير صحيحة أو الحساب غير متاح.'); } }}>
      <Field label="البريد الإلكتروني"><input type="email" required value={email} onChange={e => setEmail(e.target.value)} /></Field>
      <Field label="كلمة المرور"><input type="password" required value={password} onChange={e => setPassword(e.target.value)} /></Field>
      <button className="btn gold full" type="submit">تسجيل الدخول</button>
    </form><Link to="/forgot">استعادة كلمة المرور</Link></Card></div>;
}
export function ForgotPage() {
  const { resetPassword } = useAuth(); const [email, setEmail] = useState(''); const [msg, setMsg] = useState('');
  return <div className="auth-wrap"><Card className="auth-card"><h1>استعادة كلمة المرور</h1>{msg && <div className="alert ok">{msg}</div>}
    <form onSubmit={async e => { e.preventDefault(); await resetPassword(email); setMsg('إذا كان البريد مسجلًا، ستصلك رسالة الاستعادة.'); }}>
      <Field label="البريد الإلكتروني"><input type="email" required value={email} onChange={e => setEmail(e.target.value)} /></Field>
      <button className="btn gold full" type="submit">إرسال رابط الاستعادة</button></form><Link to="/login">العودة للدخول</Link></Card></div>;
}
export function AccountPage() {
  const { profile, changePassword, logout } = useAuth(); const [password, setPassword] = useState(''); const [msg, setMsg] = useState('');
  return <Page title="بيانات الحساب"><Card><p>البريد: {profile?.email}</p><p>الدور: {profile?.role}</p>{msg && <div className="alert ok">{msg}</div>}
    <form onSubmit={async e => { e.preventDefault(); await changePassword(password); setMsg('تم تحديث كلمة المرور.'); }}>
      <Field label="كلمة مرور جديدة"><input type="password" minLength={8} required value={password} onChange={e => setPassword(e.target.value)} /></Field>
      <button className="btn gold" type="submit">تحديث كلمة المرور</button></form>
    <button className="btn danger" onClick={() => void logout()}>تسجيل الخروج</button></Card></Page>;
}
