import React from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { I18nProvider, useI18n } from './i18n';
import { AccountPage, ForgotPage, LoginPage } from './pages/AuthPages';
import * as Owner from './pages/OwnerPages';
import * as Rest from './pages/RestaurantPages';
import * as Menu from './pages/MenuPages';
function Shell({ children }: { children: React.ReactNode }) {
  const { profile, logout } = useAuth(); const { lang, setLang } = useI18n();
  const ownerLinks = [['/owner','الرئيسية'],['/owner/restaurants','المطاعم'],['/owner/subscriptions','الاشتراكات'],['/owner/payments','المدفوعات'],['/owner/plans','الباقات'],['/owner/users','المستخدمون'],['/owner/notifications','الإشعارات'],['/owner/reports','التقارير'],['/owner/audit','السجل'],['/owner/settings','الإعدادات']];
  const restLinks = [['/restaurant','الرئيسية'],['/restaurant/profile','الملف'],['/restaurant/branches','الفروع'],['/restaurant/categories','الأقسام'],['/restaurant/products','المنتجات'],['/restaurant/addons','الإضافات'],['/restaurant/orders','الطلبات'],['/restaurant/qr','QR'],['/restaurant/subscription','الاشتراك'],['/restaurant/employees','الموظفون']];
  const links = profile?.role === 'OWNER' ? ownerLinks : restLinks;
  return <div className="shell"><aside className="side"><div className="brand">مطعمي<span>SHAHINO AI</span></div>{links.map(([to, label]) => <Link key={to} to={to}>{label}</Link>)}<Link to="/account">الحساب</Link><button onClick={() => void logout()}>تسجيل الخروج</button><button onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>{lang === 'ar' ? 'English' : 'العربية'}</button></aside><main>{children}</main><nav className="bottom">{links.slice(0, 5).map(([to, label]) => <Link key={to} to={to}>{label}</Link>)}</nav></div>;
}
function Guard({ roles, children }: { roles: string[]; children: React.ReactNode }) {
  const { profile, loading } = useAuth();
  if (loading) return <div className="page">جارٍ التحميل…</div>;
  if (!profile) return <Navigate to="/login" replace />;
  if (!roles.includes(profile.role)) return <Navigate to="/" replace />;
  return <Shell>{children}</Shell>;
}
function HomeRedirect() { const { profile, loading } = useAuth(); if (loading) return <div className="page">جارٍ التحميل…</div>; if (!profile) return <Navigate to="/login" replace />; return <Navigate to={profile.role === 'OWNER' ? '/owner' : '/restaurant'} replace />; }
export default function App() {
  return <BrowserRouter><I18nProvider><AuthProvider><Routes>
    <Route path="/" element={<HomeRedirect />} /><Route path="/login" element={<LoginPage />} /><Route path="/forgot" element={<ForgotPage />} />
    <Route path="/account" element={<Guard roles={['OWNER','RESTAURANT_ADMIN','EMPLOYEE']}><AccountPage /></Guard>} />
    <Route path="/owner" element={<Guard roles={['OWNER']}><Owner.OwnerDashboard /></Guard>} /><Route path="/owner/restaurants" element={<Guard roles={['OWNER']}><Owner.OwnerRestaurants /></Guard>} />
    <Route path="/owner/restaurants/:id" element={<Guard roles={['OWNER']}><Owner.OwnerRestaurantDetail /></Guard>} /><Route path="/owner/plans" element={<Guard roles={['OWNER']}><Owner.OwnerPlans /></Guard>} />
    <Route path="/owner/subscriptions" element={<Guard roles={['OWNER']}><Owner.OwnerSubscriptions /></Guard>} /><Route path="/owner/payments" element={<Guard roles={['OWNER']}><Owner.OwnerPayments /></Guard>} />
    <Route path="/owner/users" element={<Guard roles={['OWNER']}><Owner.OwnerUsers /></Guard>} /><Route path="/owner/notifications" element={<Guard roles={['OWNER']}><Owner.OwnerNotifications /></Guard>} />
    <Route path="/owner/reports" element={<Guard roles={['OWNER']}><Owner.OwnerReports /></Guard>} /><Route path="/owner/settings" element={<Guard roles={['OWNER']}><Owner.OwnerSettings /></Guard>} />
    <Route path="/owner/audit" element={<Guard roles={['OWNER']}><Owner.OwnerAudit /></Guard>} />
    <Route path="/restaurant" element={<Guard roles={['RESTAURANT_ADMIN','EMPLOYEE']}><Rest.RestaurantDashboard /></Guard>} /><Route path="/restaurant/profile" element={<Guard roles={['RESTAURANT_ADMIN']}><Rest.RestaurantProfile /></Guard>} />
    <Route path="/restaurant/branches" element={<Guard roles={['RESTAURANT_ADMIN','EMPLOYEE']}><Rest.RestaurantBranches /></Guard>} /><Route path="/restaurant/categories" element={<Guard roles={['RESTAURANT_ADMIN','EMPLOYEE']}><Rest.RestaurantCategories /></Guard>} />
    <Route path="/restaurant/products" element={<Guard roles={['RESTAURANT_ADMIN','EMPLOYEE']}><Rest.RestaurantProducts /></Guard>} /><Route path="/restaurant/addons" element={<Guard roles={['RESTAURANT_ADMIN','EMPLOYEE']}><Rest.RestaurantAddons /></Guard>} />
    <Route path="/restaurant/orders" element={<Guard roles={['RESTAURANT_ADMIN','EMPLOYEE']}><Rest.RestaurantOrders /></Guard>} /><Route path="/restaurant/qr" element={<Guard roles={['RESTAURANT_ADMIN']}><Rest.RestaurantQR /></Guard>} />
    <Route path="/restaurant/subscription" element={<Guard roles={['RESTAURANT_ADMIN']}><Rest.RestaurantSubscription /></Guard>} /><Route path="/restaurant/employees" element={<Guard roles={['RESTAURANT_ADMIN']}><Rest.RestaurantEmployees /></Guard>} />
    <Route path="/menu/:slug" element={<Menu.MenuHome />} /><Route path="/menu/:slug/c/:cid" element={<Menu.MenuCategory />} /><Route path="/menu/:slug/p/:pid" element={<Menu.MenuProduct />} /><Route path="/menu/:slug/cart" element={<Menu.MenuCart />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></AuthProvider></I18nProvider></BrowserRouter>;
}
