import React, { useState } from 'react';
import QRCode from 'qrcode';
import { useAuth } from '../auth/AuthContext';
import { Card, Empty, Field, Page, Stat, useAsync } from '../components/ui';
import * as api from '../services/api';
import type { Branch, Category, Product } from '../types';
function useRid() { const { profile } = useAuth(); return profile?.restaurantId ?? ''; }
export function RestaurantDashboard() {
  const rid = useRid(); const rest = useAsync(() => api.getRestaurant(rid), [rid]); const orders = useAsync(() => api.listOrders(rid), [rid]); const cats = useAsync(() => api.listSub<Category>(rid, 'categories'), [rid]); const prods = useAsync(() => api.listSub<Product>(rid, 'products'), [rid]); const branches = useAsync(() => api.listBranches(rid), [rid]);
  return <Page title="لوحة المطعم"><div className="grid stats"><Stat label="الطلبات" value={orders.data?.length ?? 0} /><Stat label="طلبات جديدة" value={(orders.data ?? []).filter(o => o.status === 'NEW').length} /><Stat label="المنتجات" value={prods.data?.length ?? 0} /><Stat label="الأقسام" value={cats.data?.length ?? 0} /><Stat label="الفروع" value={branches.data?.length ?? 0} /><Stat label="حالة الاشتراك" value={rest.data?.subscriptionStatus ?? 'PENDING'} /><Stat label="انتهاء الاشتراك" value={api.tsToDate(rest.data?.subscriptionEndAt)} /></div></Page>;
}
export function RestaurantProfile() {
  const rid = useRid(); const { data, reload } = useAsync(() => api.getRestaurant(rid), [rid]); const [form, setForm] = useState<Record<string, string>>({});
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  const upload = async (kind: 'logoUrl'|'coverUrl', file: File) => { const url = await api.uploadImage(`restaurants/${rid}/${kind}-${Date.now()}-${file.name}`, file); await api.updateRestaurant(rid, { [kind]: url }); await reload(); };
  if (!data) return <Page title="الملف الشخصي"><Empty text="جارٍ التحميل." /></Page>;
  return <Page title="الملف الشخصي"><Card>{data.logoUrl && <img className="logo" src={data.logoUrl} alt="" />}<form className="grid form" onSubmit={async e => { e.preventDefault(); await api.updateRestaurant(rid, { ...form, deliveryFee: Number(form.deliveryFee ?? data.deliveryFee) }); await reload(); }}>
    <Field label="اسم المطعم"><input defaultValue={data.nameAr} onChange={e => set('nameAr', e.target.value)} /></Field><Field label="الاسم بالإنجليزية"><input defaultValue={data.nameEn} onChange={e => set('nameEn', e.target.value)} /></Field>
    <Field label="الهاتف"><input defaultValue={data.phone} onChange={e => set('phone', e.target.value)} /></Field><Field label="WhatsApp"><input defaultValue={data.whatsapp} onChange={e => set('whatsapp', e.target.value)} /></Field>
    <Field label="العنوان"><input defaultValue={data.address} onChange={e => set('address', e.target.value)} /></Field><Field label="أوقات العمل"><input defaultValue={data.workingHours} onChange={e => set('workingHours', e.target.value)} /></Field>
    <Field label="رسوم التوصيل"><input type="number" defaultValue={data.deliveryFee} onChange={e => set('deliveryFee', e.target.value)} /></Field><Field label="الوصف"><textarea defaultValue={data.descriptionAr} onChange={e => set('descriptionAr', e.target.value)} /></Field>
    <Field label="الشعار"><input type="file" accept="image/*" onChange={e => e.target.files && void upload('logoUrl', e.target.files[0])} /></Field><Field label="صورة الغلاف"><input type="file" accept="image/*" onChange={e => e.target.files && void upload('coverUrl', e.target.files[0])} /></Field>
    <button className="btn gold" type="submit">حفظ</button></form></Card></Page>;
}
export function RestaurantBranches() {
  const rid = useRid(); const { data, reload } = useAsync(() => api.listBranches(rid), [rid]); const [form, setForm] = useState<Record<string, string>>({});
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  return <Page title="الفروع"><Card><form className="grid form" onSubmit={async e => { e.preventDefault(); await api.saveBranch(rid, { ...form, active: true }); await reload(); }}>
    <Field label="اسم الفرع"><input required onChange={e => set('name', e.target.value)} /></Field><Field label="العنوان"><input onChange={e => set('address', e.target.value)} /></Field>
    <Field label="رقم التواصل"><input onChange={e => set('phone', e.target.value)} /></Field><Field label="ساعات العمل"><input onChange={e => set('hours', e.target.value)} /></Field>
    <Field label="رابط الخريطة"><input onChange={e => set('mapUrl', e.target.value)} /></Field><button className="btn gold" type="submit">إضافة فرع</button></form></Card>
    <div className="list">{(data ?? []).map((b: Branch) => <Card key={b.id}><div className="row between"><div><h3>{b.name}</h3><p>{b.address} · {b.phone}</p></div><div className="row"><button className="btn" onClick={async () => { await api.saveBranch(rid, { id: b.id, active: !b.active }); await reload(); }}>{b.active ? 'تعطيل' : 'تفعيل'}</button><button className="btn danger" onClick={async () => { await api.deleteBranch(rid, b.id); await reload(); }}>حذف</button></div></div></Card>)}</div></Page>;
}
export function RestaurantCategories() {
  const rid = useRid(); const { data, reload } = useAsync(() => api.listSub<Category>(rid, 'categories'), [rid]); const [form, setForm] = useState<Record<string, string>>({});
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  return <Page title="الأقسام"><Card><form className="grid form" onSubmit={async e => { e.preventDefault(); let imageUrl = ''; const fileInput = document.getElementById('cat-img') as HTMLInputElement; if (fileInput.files?.[0]) imageUrl = await api.uploadImage(`restaurants/${rid}/categories/${Date.now()}-${fileInput.files[0].name}`, fileInput.files[0]); await api.saveCategory(rid, { nameAr: form.nameAr, nameEn: form.nameEn, sortOrder: Number(form.sortOrder || 0), active: true, imageUrl }); await reload(); }}>
    <Field label="الاسم بالعربية"><input required onChange={e => set('nameAr', e.target.value)} /></Field><Field label="الاسم بالإنجليزية"><input onChange={e => set('nameEn', e.target.value)} /></Field>
    <Field label="الترتيب"><input type="number" onChange={e => set('sortOrder', e.target.value)} /></Field><Field label="صورة القسم"><input id="cat-img" type="file" accept="image/*" /></Field>
    <button className="btn gold" type="submit">إضافة قسم</button></form></Card>
    <div className="list">{(data ?? []).map(c => <Card key={c.id}><div className="row between"><h3>{c.nameAr}</h3><div className="row"><button className="btn" onClick={async () => { await api.saveCategory(rid, { id: c.id, active: !c.active }); await reload(); }}>{c.active ? 'تعطيل' : 'تفعيل'}</button><button className="btn danger" onClick={async () => { await api.deleteCategory(rid, c.id); await reload(); }}>حذف</button></div></div></Card>)}</div></Page>;
}
export function RestaurantProducts() {
  const rid = useRid(); const cats = useAsync(() => api.listSub<Category>(rid, 'categories'), [rid]); const { data, reload } = useAsync(() => api.listSub<Product>(rid, 'products'), [rid]); const [form, setForm] = useState<Record<string, string>>({});
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  const parseSizes = (s: string) => s.split(',').map(x => x.trim()).filter(Boolean).map((x, i) => { const [name, delta] = x.split(':'); return { id: `size-${i}-${name}`, nameAr: name, nameEn: name, priceDelta: Number(delta || 0) }; });
  const parseAddons = (s: string) => s.split(',').map(x => x.trim()).filter(Boolean).map((x, i) => { const [name, price] = x.split(':'); return { id: `addon-${i}-${name}`, nameAr: name, nameEn: name, price: Number(price || 0), required: false, min: 0, max: 1 }; });
  return <Page title="المنتجات"><Card><form className="grid form" onSubmit={async e => { e.preventDefault(); let imageUrl = ''; const fi = document.getElementById('prod-img') as HTMLInputElement; if (fi.files?.[0]) imageUrl = await api.uploadImage(`restaurants/${rid}/products/${Date.now()}-${fi.files[0].name}`, fi.files[0]); await api.saveProduct(rid, { categoryId: form.categoryId, nameAr: form.nameAr, nameEn: form.nameEn, descAr: form.descAr, price: Number(form.price), discountPrice: form.discountPrice ? Number(form.discountPrice) : null, imageUrl, available: true, sortOrder: Number(form.sortOrder || 0), sizes: parseSizes(form.sizes || ''), addons: parseAddons(form.addons || '') }); await reload(); }}>
    <Field label="القسم"><select required onChange={e => set('categoryId', e.target.value)}><option value="">اختر</option>{(cats.data ?? []).map(c => <option key={c.id} value={c.id}>{c.nameAr}</option>)}</select></Field>
    <Field label="اسم المنتج"><input required onChange={e => set('nameAr', e.target.value)} /></Field><Field label="الاسم بالإنجليزية"><input onChange={e => set('nameEn', e.target.value)} /></Field>
    <Field label="الوصف"><textarea onChange={e => set('descAr', e.target.value)} /></Field><Field label="السعر"><input type="number" step="0.01" required onChange={e => set('price', e.target.value)} /></Field>
    <Field label="سعر الخصم"><input type="number" step="0.01" onChange={e => set('discountPrice', e.target.value)} /></Field><Field label="الأحجام: الاسم:الفرق, ..."><input placeholder="كبير:20" onChange={e => set('sizes', e.target.value)} /></Field>
    <Field label="الإضافات: الاسم:السعر, ..."><input placeholder="جبن:5" onChange={e => set('addons', e.target.value)} /></Field><Field label="الترتيب"><input type="number" onChange={e => set('sortOrder', e.target.value)} /></Field>
    <Field label="الصورة"><input id="prod-img" type="file" accept="image/*" /></Field><button className="btn gold" type="submit">إضافة منتج</button></form></Card>
    <div className="list">{(data ?? []).map(p => <Card key={p.id}><div className="row between"><div><h3>{p.nameAr}</h3><p>{p.price} · {p.available ? 'متاح' : 'غير متاح'}</p></div><div className="row"><button className="btn" onClick={async () => { await api.saveProduct(rid, { id: p.id, available: !p.available }); await reload(); }}>{p.available ? 'إيقاف' : 'تفعيل'}</button><button className="btn danger" onClick={async () => { await api.deleteProduct(rid, p.id); await reload(); }}>حذف</button></div></div></Card>)}</div></Page>;
}
export function RestaurantAddons() {
  const rid = useRid(); const { data } = useAsync(() => api.listSub<Product>(rid, 'products'), [rid]);
  return <Page title="الإضافات والأحجام"><div className="list">{(data ?? []).map(p => <Card key={p.id}><h3>{p.nameAr}</h3><p>الأحجام: {p.sizes.map(s => `${s.nameAr} (+${s.priceDelta})`).join('، ') || 'لا توجد'}</p><p>الإضافات: {p.addons.map(a => `${a.nameAr} (${a.price})`).join('، ') || 'لا توجد'}</p><p className="muted">تعديل الأحجام والإضافات يتم من نموذج المنتج في صفحة المنتجات.</p></Card>)}</div></Page>;
}
const statuses = ['NEW','PENDING_CONFIRMATION','CONFIRMED','PREPARING','READY','OUT_FOR_DELIVERY','COMPLETED','CANCELLED'];
export function RestaurantOrders() {
  const rid = useRid(); const { data, reload } = useAsync(() => api.listOrders(rid), [rid]); const [q, setQ] = useState(''); const [st, setSt] = useState('');
  const list = (data ?? []).filter(o => (!st || o.status === st) && (!q || o.orderNumber.includes(q)));
  return <Page title="الطلبات"><div className="row"><Field label="بحث برقم الطلب"><input value={q} onChange={e => setQ(e.target.value)} /></Field><Field label="الحالة"><select value={st} onChange={e => setSt(e.target.value)}><option value="">الكل</option>{statuses.map(s => <option key={s} value={s}>{s}</option>)}</select></Field></div>
    {list.length === 0 ? <Empty text="لا توجد طلبات." /> : <div className="list">{list.map(o => <Card key={o.id}><h3>{o.orderNumber} — {o.total}</h3><p>{o.customer.name} · {o.customer.phone} · {o.fulfillment} · {api.tsToDate(o.createdAt)}</p><p>{o.items.map(i => `${i.nameAr} ×${i.quantity}`).join('، ')}</p>
      <div className="row"><select defaultValue={o.status} id={`st-${o.id}`}>{statuses.map(s => <option key={s} value={s}>{s}</option>)}</select><button className="btn gold" onClick={async () => { const sel = document.getElementById(`st-${o.id}`) as HTMLSelectElement; await api.updateOrderStatus(o.id, sel.value); await reload(); }}>تحديث الحالة</button></div></Card>)}</div>}</Page>;
}
export function RestaurantQR() {
  const rid = useRid(); const { data } = useAsync(() => api.getRestaurant(rid), [rid]); const [png, setPng] = useState(''); const [svg, setSvg] = useState('');
  const url = data ? `${window.location.origin}/menu/${data.slug}` : '';
  const gen = async () => { setPng(await QRCode.toDataURL(url, { width: 800 })); setSvg(await QRCode.toString(url, { type: 'svg' })); };
  return <Page title="QR Code"><Card><p>رابط المنيو: {url}</p><button className="btn gold" onClick={() => void gen()}>إنشاء QR</button>
    {png && <div><img className="qr" src={png} alt="QR" /><div className="row"><a className="btn" href={png} download="menu-qr.png">تنزيل PNG</a><a className="btn" href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`} download="menu-qr.svg">تنزيل SVG</a><button className="btn" onClick={() => window.print()}>طباعة</button></div></div>}</Card></Page>;
}
export function RestaurantSubscription() {
  const rid = useRid(); const rest = useAsync(() => api.getRestaurant(rid), [rid]); const plans = useAsync(() => api.listPlans()); const pays = useAsync(() => api.listPayments()); const settings = useAsync(() => api.getSettings()); const [planId, setPlanId] = useState(''); const [method, setMethod] = useState('bank'); const [msg, setMsg] = useState('');
  const plan = plans.data?.find(p => p.id === planId);
  return <Page title="الاشتراك"><Card><p>الحالة: {rest.data?.subscriptionStatus ?? 'PENDING'}</p><p>الانتهاء: {api.tsToDate(rest.data?.subscriptionEndAt)}</p><p>بيانات التحويل: {settings.data?.bankTransfer || '—'} {settings.data?.stcPay ? `· STC Pay: ${settings.data.stcPay}` : ''}</p>
    {msg && <div className="alert ok">{msg}</div>}<form onSubmit={async e => { e.preventDefault(); const fi = document.getElementById('receipt') as HTMLInputElement; if (!plan || !fi.files?.[0]) return; await api.createPayment(rid, plan.id, plan.setupFee + plan.monthlyFee, method, fi.files[0]); setMsg('تم رفع الإيصال بحالة PENDING لمراجعة مالك المنصة.'); await pays.reload(); }}>
      <Field label="الباقة"><select required onChange={e => setPlanId(e.target.value)}><option value="">اختر</option>{(plans.data ?? []).filter(p => p.active).map(p => <option key={p.id} value={p.id}>{p.name} — تأسيس {p.setupFee} + شهري {p.monthlyFee}</option>)}</select></Field>
      {plan && <p>المبلغ المطلوب: {plan.setupFee + plan.monthlyFee}</p>}<Field label="وسيلة الدفع"><select value={method} onChange={e => setMethod(e.target.value)}><option value="bank">تحويل بنكي</option><option value="stc">STC Pay</option></select></Field>
      <Field label="إيصال الدفع"><input id="receipt" type="file" accept="image/*,.pdf" required /></Field><button className="btn gold" type="submit">رفع الإيصال</button></form></Card>
    <Card><h2>سجل المدفوعات</h2>{(pays.data ?? []).filter(p => p.restaurantId === rid).map(p => <p key={p.id}>{p.amount} · {p.status} · {api.tsToDate(p.createdAt)} {p.rejectReason ? `· ${p.rejectReason}` : ''}</p>)}</Card></Page>;
}
export function RestaurantEmployees() {
  const rid = useRid(); const users = useAsync(() => api.listUsers()); const [form, setForm] = useState<Record<string, string>>({});
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  return <Page title="الموظفون"><Card><form className="grid form" onSubmit={async e => { e.preventDefault(); await api.createEmployee({ ...form, restaurantId: rid, permissions: (form.permissions || '').split(',').map(s => s.trim()).filter(Boolean) }); await users.reload(); }}>
    <Field label="البريد"><input type="email" required onChange={e => set('email', e.target.value)} /></Field><Field label="كلمة المرور"><input type="password" required minLength={8} onChange={e => set('password', e.target.value)} /></Field>
    <Field label="الاسم"><input onChange={e => set('displayName', e.target.value)} /></Field><Field label="الصلاحيات"><input placeholder="manage_orders" onChange={e => set('permissions', e.target.value)} /></Field>
    <button className="btn gold" type="submit">إضافة موظف</button></form></Card>
    <div className="list">{(users.data ?? []).filter(u => u.restaurantId === rid).map(u => <Card key={u.uid}><div className="row between"><div><h3>{u.displayName || u.email}</h3><p className="muted">{u.role} · {(u.permissions ?? []).join('، ')}</p></div><button className="btn" onClick={async () => { await api.setUserDisabled(u.uid, !u.disabled); await users.reload(); }}>{u.disabled ? 'تفعيل' : 'تعطيل'}</button></div></Card>)}</div></Page>;
}
