import React, { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Card, Empty, Field, Page, Stat, useAsync } from '../components/ui';
import * as api from '../services/api';
import type { Category, Plan, Product, Restaurant } from '../types';
export function OwnerDashboard() {
  const rests = useAsync(() => api.listRestaurants()); const subs = useAsync(() => api.listSubscriptions()); const pays = useAsync(() => api.listPayments()); const orders = useAsync(() => api.listOrders());
  const revenue = (pays.data ?? []).filter(p => p.status === 'APPROVED').reduce((s, p) => s + p.amount, 0);
  return <Page title="لوحة مالك المنصة"><div className="grid stats">
    <Stat label="إجمالي المطاعم" value={rests.data?.length ?? 0} to="/owner/restaurants" /><Stat label="المطاعم النشطة" value={(rests.data ?? []).filter(r => r.status === 'active').length} to="/owner/restaurants?status=active" />
    <Stat label="المطاعم الموقوفة" value={(rests.data ?? []).filter(r => r.status === 'suspended').length} to="/owner/restaurants?status=suspended" /><Stat label="الاشتراكات النشطة" value={(subs.data ?? []).filter(s => s.status === 'ACTIVE').length} to="/owner/subscriptions?status=ACTIVE" />
    <Stat label="الاشتراكات المنتهية" value={(subs.data ?? []).filter(s => s.status === 'EXPIRED').length} to="/owner/subscriptions?status=EXPIRED" /><Stat label="مدفوعات معلقة" value={(pays.data ?? []).filter(p => p.status === 'PENDING').length} to="/owner/payments" />
    <Stat label="الإيرادات المعتمدة" value={`${revenue} ر.س`} to="/owner/payments" /><Stat label="إجمالي الطلبات" value={orders.data?.length ?? 0} to="/owner/reports" /></div>
    <Card><h2>الإيرادات حسب الحالة</h2>{['PENDING','APPROVED','REJECTED'].map(st => { const v = (pays.data ?? []).filter(p => p.status === st).reduce((s, p) => s + p.amount, 0); return <div key={st} className="bar-row"><span>{st}</span><div className="bar"><i style={{ width: `${Math.min(100, v)}%` }} /></div><b>{v}</b></div>; })}</Card></Page>;
}
export function OwnerRestaurants() {
  const { data, reload, error } = useAsync(() => api.listRestaurants()); const [q, setQ] = useState(''); const [form, setForm] = useState<Record<string, string>>({ country: 'SA' }); const [msg, setMsg] = useState(''); const [params] = useSearchParams(); const statusFilter = params.get('status');
  const list = useMemo(() => (data ?? []).filter(r => (!statusFilter || r.status === statusFilter) && `${r.nameAr} ${r.nameEn} ${r.slug}`.includes(q)), [data, q, statusFilter]);
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  return <Page title="المطاعم">{error && <div className="alert">{error}</div>}{msg && <div className="alert ok">{msg}</div>}
    <Card><h2>إضافة مطعم ومديره</h2><form className="grid form" onSubmit={async e => { e.preventDefault(); await api.createRestaurantWithAdmin({ ...form, deliveryFee: Number(form.deliveryFee || 0) }); setMsg('تم إنشاء المطعم وحساب المدير.'); await reload(); }}>
      <Field label="اسم المطعم بالعربية"><input required onChange={e => set('nameAr', e.target.value)} /></Field><Field label="الاسم بالإنجليزية"><input required onChange={e => set('nameEn', e.target.value)} /></Field>
      <Field label="الرابط المختصر slug"><input required onChange={e => set('slug', e.target.value)} /></Field><Field label="الدولة"><select value={form.country} onChange={e => set('country', e.target.value)}><option value="SA">السعودية</option><option value="EG">مصر</option></select></Field>
      <Field label="الهاتف"><input required onChange={e => set('phone', e.target.value)} /></Field><Field label="WhatsApp"><input required onChange={e => set('whatsapp', e.target.value)} /></Field>
      <Field label="العنوان"><input onChange={e => set('address', e.target.value)} /></Field><Field label="رسوم التوصيل"><input type="number" onChange={e => set('deliveryFee', e.target.value)} /></Field>
      <Field label="بريد مدير المطعم"><input type="email" required onChange={e => set('adminEmail', e.target.value)} /></Field><Field label="كلمة مرور المدير"><input type="password" required minLength={8} onChange={e => set('adminPassword', e.target.value)} /></Field>
      <Field label="اسم المدير"><input onChange={e => set('adminName', e.target.value)} /></Field><button className="btn gold" type="submit">إنشاء المطعم</button></form></Card>
    <Field label="بحث"><input value={q} onChange={e => setQ(e.target.value)} /></Field>
    {list.length === 0 ? <Empty text="لا توجد مطاعم مطابقة." /> : <div className="list">{list.map((r: Restaurant) => <Card key={r.id}><div className="row between"><div><h3><Link to={`/menu/${r.slug}`}>{r.nameAr}</Link></h3><p className="muted">/menu/{r.slug} · {r.status} · {r.subscriptionStatus ?? 'PENDING'}</p></div><div className="row"><Link className="btn gold" to={`/menu/${r.slug}`}>عرض المنيو</Link><Link className="btn" to={`/owner/restaurants/${r.id}`}>التفاصيل</Link><button className="btn" onClick={async () => { await api.setRestaurantStatus(r.id, r.status === 'active' ? 'suspended' : 'active'); await reload(); }}>{r.status === 'active' ? 'إيقاف' : 'تفعيل'}</button></div></div></Card>)}</div>}</Page>;
}
export function OwnerRestaurantDetail() {
  const { id = '' } = useParams(); const { data } = useAsync(() => api.getRestaurant(id), [id]); const branches = useAsync(() => api.listBranches(id), [id]); const users = useAsync(() => api.listUsers());
  const categories = useAsync(() => api.listSub<Category>(id, 'categories'), [id]); const products = useAsync(() => api.listSub<Product>(id, 'products'), [id]);
  if (!data) return <Page title="تفاصيل المطعم"><Empty text="جارٍ التحميل أو المطعم غير موجود." /></Page>;
  const manager = (users.data ?? []).find(u => u.restaurantId === id && u.role === 'RESTAURANT_ADMIN');
  return <Page title={data.nameAr} actions={<Link className="btn gold" to={`/menu/${data.slug}`}>عرض المنيو</Link>}><Card><p>الرابط: /menu/{data.slug}</p><p>الحالة: {data.status}</p><p>المدير: {manager?.email ?? '—'}</p><p>الهاتف: {data.phone} · WhatsApp: {data.whatsapp}</p><p>العنوان: {data.address}</p></Card>
    <Card><h2>المنيو</h2>{(categories.data ?? []).length === 0 ? <Empty text="لا توجد أقسام بعد." /> : categories.data!.map(c => <div key={c.id}><h3>{c.nameAr}</h3>{(products.data ?? []).filter(p => p.categoryId === c.id).map(p => <p key={p.id}>{p.nameAr} — {p.price} {data.currency}{p.available ? '' : ' · غير متاح'}</p>)}</div>)}</Card>
    <Card><h2>الفروع</h2>{(branches.data ?? []).length === 0 ? <Empty text="لا توجد فروع." /> : branches.data!.map(b => <p key={b.id}>{b.name} — {b.address}</p>)}</Card></Page>;
}
export function OwnerPlans() {
  const { data, reload } = useAsync(() => api.listPlans()); const [form, setForm] = useState<Record<string, string>>({});
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  return <Page title="الباقات" actions={<button className="btn gold" onClick={async () => { await api.seedDefaultPlans(); await reload(); }}>إنشاء الباقات الافتراضية</button>}>
    <Card><form className="grid form" onSubmit={async e => { e.preventDefault(); await api.savePlan({ name: form.name, setupFee: Number(form.setupFee), monthlyFee: Number(form.monthlyFee), durationDays: Number(form.durationDays || 30), maxBranches: Number(form.maxBranches || 1), maxEmployees: Number(form.maxEmployees || 3), maxProducts: Number(form.maxProducts || 100), features: (form.features || '').split(',').map(s => s.trim()).filter(Boolean), active: true }); await reload(); }}>
      <Field label="اسم الباقة"><input required onChange={e => set('name', e.target.value)} /></Field><Field label="رسوم التأسيس"><input type="number" required onChange={e => set('setupFee', e.target.value)} /></Field>
      <Field label="السعر الشهري"><input type="number" required onChange={e => set('monthlyFee', e.target.value)} /></Field><Field label="المدة بالأيام"><input type="number" defaultValue={30} onChange={e => set('durationDays', e.target.value)} /></Field>
      <Field label="عدد الفروع"><input type="number" onChange={e => set('maxBranches', e.target.value)} /></Field><Field label="عدد الموظفين"><input type="number" onChange={e => set('maxEmployees', e.target.value)} /></Field>
      <Field label="عدد المنتجات"><input type="number" onChange={e => set('maxProducts', e.target.value)} /></Field><Field label="المميزات مفصولة بفاصلة"><input onChange={e => set('features', e.target.value)} /></Field>
      <button className="btn gold" type="submit">حفظ الباقة</button></form></Card>
    <div className="list">{(data ?? []).map((p: Plan) => <Card key={p.id}><div className="row between"><div><h3>{p.name}</h3><p>تأسيس {p.setupFee} · شهري {p.monthlyFee} · {p.durationDays} يوم</p><p className="muted">{p.features.join('، ')}</p></div><button className="btn" onClick={async () => { await api.savePlan({ id: p.id, archived: true, active: false }); await reload(); }}>أرشفة</button></div></Card>)}</div></Page>;
}
export function OwnerSubscriptions() {
  const { data } = useAsync(() => api.listSubscriptions()); const rests = useAsync(() => api.listRestaurants()); const [params] = useSearchParams(); const statusFilter = params.get('status');
  const name = (id: string) => rests.data?.find(r => r.id === id)?.nameAr ?? id;
  const list = (data ?? []).filter(s => !statusFilter || s.status === statusFilter);
  return <Page title="الاشتراكات">{list.length === 0 ? <Empty text="لا توجد اشتراكات بعد." /> : <div className="list">{list.map(s => <Card key={s.id}><h3>{name(s.restaurantId)}</h3><p>الحالة: {s.status}</p><p>البداية: {api.tsToDate(s.startAt)} · النهاية: {api.tsToDate(s.endAt)}</p></Card>)}</div>}</Page>;
}
export function OwnerPayments() {
  const { data, reload } = useAsync(() => api.listPayments()); const rests = useAsync(() => api.listRestaurants()); const [reason, setReason] = useState('');
  const name = (id: string) => rests.data?.find(r => r.id === id)?.nameAr ?? id;
  return <Page title="المدفوعات"><Field label="سبب الرفض عند الرفض"><input value={reason} onChange={e => setReason(e.target.value)} /></Field>
    {(data ?? []).length === 0 ? <Empty text="لا توجد مدفوعات." /> : <div className="list">{data!.map(p => <Card key={p.id}><h3>{name(p.restaurantId)} — {p.amount}</h3><p>{p.method} · {p.status} · {api.tsToDate(p.createdAt)}</p><a href={p.receiptUrl} target="_blank" rel="noreferrer">عرض الإيصال</a>
      {p.status === 'PENDING' && <div className="row"><button className="btn gold" onClick={async () => { try { await api.reviewPayment(p.id, true); } catch (e) { alert(e instanceof Error ? e.message : 'تعذر اعتماد الدفعة.'); } await reload(); }}>قبول وتفعيل</button><button className="btn danger" onClick={async () => { try { await api.reviewPayment(p.id, false, reason); } catch (e) { alert(e instanceof Error ? e.message : 'تعذر رفض الدفعة.'); } await reload(); }}>رفض</button></div>}</Card>)}</div>}</Page>;
}
export function OwnerUsers() {
  const { data, reload } = useAsync(() => api.listUsers()); const rests = useAsync(() => api.listRestaurants()); const [form, setForm] = useState<Record<string, string>>({ role: 'EMPLOYEE' });
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  return <Page title="المستخدمون"><Card><form className="grid form" onSubmit={async e => { e.preventDefault(); await api.createEmployee({ ...form, permissions: (form.permissions || '').split(',').map(s => s.trim()).filter(Boolean) }); await reload(); }}>
    <Field label="المطعم"><select required onChange={e => set('restaurantId', e.target.value)}><option value="">اختر</option>{(rests.data ?? []).map(r => <option key={r.id} value={r.id}>{r.nameAr}</option>)}</select></Field>
    <Field label="البريد"><input type="email" required onChange={e => set('email', e.target.value)} /></Field><Field label="كلمة المرور"><input type="password" required minLength={8} onChange={e => set('password', e.target.value)} /></Field>
    <Field label="الاسم"><input onChange={e => set('displayName', e.target.value)} /></Field><Field label="الصلاحيات مفصولة بفاصلة"><input placeholder="manage_orders,manage_products" onChange={e => set('permissions', e.target.value)} /></Field>
    <button className="btn gold" type="submit">إنشاء موظف</button></form></Card>
    <div className="list">{(data ?? []).map(u => <Card key={u.uid}><div className="row between"><div><h3>{u.displayName || u.email}</h3><p className="muted">{u.email} · {u.role} · {u.disabled ? 'موقوف' : 'نشط'}</p></div><button className="btn" onClick={async () => { await api.setUserDisabled(u.uid, !u.disabled); await reload(); }}>{u.disabled ? 'تفعيل' : 'تعطيل'}</button></div></Card>)}</div></Page>;
}
export function OwnerNotifications() {
  const { data, reload } = useAsync(() => api.listNotifications()); const [form, setForm] = useState<Record<string, string>>({ audience: 'all' });
  return <Page title="الإشعارات"><Card><form onSubmit={async e => { e.preventDefault(); await api.sendNotification(form); await reload(); }}>
    <Field label="العنوان"><input required onChange={e => setForm(f => ({ ...f, title: e.target.value }))} /></Field><Field label="النص"><textarea required onChange={e => setForm(f => ({ ...f, body: e.target.value }))} /></Field>
    <Field label="الجمهور"><select onChange={e => setForm(f => ({ ...f, audience: e.target.value }))}><option value="all">كل المطاعم</option><option value="restaurant">مطعم محدد</option></select></Field>
    <Field label="معرف المطعم عند التحديد"><input onChange={e => setForm(f => ({ ...f, restaurantId: e.target.value }))} /></Field><button className="btn gold" type="submit">إرسال</button></form></Card>
    <div className="list">{(data ?? []).map(n => <Card key={n.id}><h3>{n.title}</h3><p>{n.body}</p></Card>)}</div></Page>;
}
export function OwnerReports() {
  const pays = useAsync(() => api.listPayments()); const subs = useAsync(() => api.listSubscriptions()); const rests = useAsync(() => api.listRestaurants());
  const download = () => { const rows = [['paymentId','restaurantId','amount','status','createdAt'], ...(pays.data ?? []).map(p => [p.id, p.restaurantId, String(p.amount), p.status, api.tsToDate(p.createdAt)])]; const csv = rows.map(r => r.join(',')).join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'mataami-report.csv'; a.click(); };
  return <Page title="التقارير" actions={<button className="btn gold" onClick={download}>تصدير CSV</button>}><div className="grid stats"><Stat label="المطاعم" value={rests.data?.length ?? 0} /><Stat label="الاشتراكات" value={subs.data?.length ?? 0} /><Stat label="المدفوعات" value={pays.data?.length ?? 0} /><Stat label="إيرادات معتمدة" value={(pays.data ?? []).filter(p => p.status === 'APPROVED').reduce((s, p) => s + p.amount, 0)} /></div></Page>;
}
export function OwnerSettings() {
  const { data, reload } = useAsync(() => api.getSettings()); const [form, setForm] = useState<Record<string, string>>({});
  return <Page title="إعدادات النظام"><Card><form onSubmit={async e => { e.preventDefault(); await api.saveSettings({ ...form, graceDays: Number(form.graceDays || data?.graceDays || 3) }); await reload(); }}>
    <Field label="اسم المنصة"><input defaultValue={data?.platformName} onChange={e => setForm(f => ({ ...f, platformName: e.target.value }))} /></Field>
    <Field label="بريد الدعم"><input defaultValue={data?.supportEmail} onChange={e => setForm(f => ({ ...f, supportEmail: e.target.value }))} /></Field>
    <Field label="هاتف الدعم"><input defaultValue={data?.supportPhone} onChange={e => setForm(f => ({ ...f, supportPhone: e.target.value }))} /></Field>
    <Field label="بيانات التحويل البنكي"><textarea defaultValue={data?.bankTransfer} onChange={e => setForm(f => ({ ...f, bankTransfer: e.target.value }))} /></Field>
    <Field label="STC Pay"><input defaultValue={data?.stcPay} onChange={e => setForm(f => ({ ...f, stcPay: e.target.value }))} /></Field>
    <Field label="أيام السماح بعد الانتهاء"><input type="number" defaultValue={data?.graceDays} onChange={e => setForm(f => ({ ...f, graceDays: e.target.value }))} /></Field>
    <button className="btn gold" type="submit">حفظ</button></form></Card></Page>;
}
export function OwnerAudit() { const { data } = useAsync(() => api.listAudit()); return <Page title="سجل العمليات">{(data ?? []).length === 0 ? <Empty text="لا توجد عمليات مسجلة." /> : <div className="list">{data!.map(a => { const rec = a as Record<string, unknown>; return <Card key={String(rec.id)}><p>{String(rec.action)} · {String(rec.entity)} · {String(rec.entityId)}</p><p className="muted">{String(rec.actorUid)}</p></Card>; })}</div>}</Page>; }
