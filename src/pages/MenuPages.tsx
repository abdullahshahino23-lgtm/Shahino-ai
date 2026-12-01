import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Card, Empty, Field, Page, useAsync } from '../components/ui';
import * as api from '../services/api';
import type { Category, Product, CartItem } from '../types';
import { effectivePrice, lineTotal, validateAddons } from '../utils/pricing';
import { useI18n } from '../i18n';
function useMenu() { const { slug = '' } = useParams(); const rest = useAsync(() => api.getRestaurantBySlug(slug), [slug]); const rid = rest.data?.id ?? ''; const cats = useAsync(() => rid ? api.listSub<Category>(rid, 'categories') : Promise.resolve([]), [rid]); const prods = useAsync(() => rid ? api.listSub<Product>(rid, 'products') : Promise.resolve([]), [rid]); return { slug, rest, cats, prods }; }
function cartKey(slug: string) { return `mataami-cart-${slug}`; }
function loadCart(slug: string): CartItem[] { try { return JSON.parse(localStorage.getItem(cartKey(slug)) || '[]') as CartItem[]; } catch { return []; } }
function saveCart(slug: string, items: CartItem[]) { localStorage.setItem(cartKey(slug), JSON.stringify(items)); }
export function MenuHome() {
  const { slug, rest, cats } = useMenu(); const { lang } = useI18n();
  if (rest.loading) return <Page title="المنيو"><Empty text="جارٍ التحميل." /></Page>;
  if (!rest.data) return <Page title="المنيو"><Empty text="المطعم غير موجود أو غير مفعّل." /></Page>;
  const r = rest.data; const expired = r.subscriptionStatus === 'EXPIRED' || r.subscriptionStatus === 'SUSPENDED' || r.subscriptionStatus === 'CANCELLED';
  return <div className="menu-wrap"><header className="menu-hero">{r.coverUrl && <img src={r.coverUrl} alt="" />}<div>{r.logoUrl && <img className="logo" src={r.logoUrl} alt="" />}<h1>{lang === 'ar' ? r.nameAr : r.nameEn}</h1><p>{r.address} · {r.workingHours}</p><p>{r.phone}</p></div></header>
    {expired && <div className="alert">انتهى اشتراك المطعم مؤقتًا. الطلبات متوقفة حاليًا.</div>}
    <div className="cat-grid">{(cats.data ?? []).filter(c => c.active).map(c => <Link key={c.id} className="cat-card" to={`/menu/${slug}/c/${c.id}`}>{c.imageUrl ? <img src={c.imageUrl} alt="" /> : <span className="cat-fallback">{c.nameAr.slice(0, 1)}</span>}<strong>{lang === 'ar' ? c.nameAr : c.nameEn}</strong></Link>)}</div>
    <Link className="btn gold full" to={`/menu/${slug}/cart`}>السلة</Link></div>;
}
export function MenuCategory() {
  const { slug, cats, prods } = useMenu(); const { cid = '' } = useParams(); const { lang } = useI18n();
  const cat = cats.data?.find(c => c.id === cid); const list = (prods.data ?? []).filter(p => p.categoryId === cid && p.available);
  return <Page title={cat ? (lang === 'ar' ? cat.nameAr : cat.nameEn) : 'القسم'}>{list.length === 0 ? <Empty text="لا توجد منتجات متاحة في هذا القسم." /> : <div className="prod-grid">{list.map(p => <Link key={p.id} className="prod-card" to={`/menu/${slug}/p/${p.id}`}>{p.imageUrl && <img src={p.imageUrl} alt="" />}<strong>{lang === 'ar' ? p.nameAr : p.nameEn}</strong><span>{lang === 'ar' ? p.descAr : p.descEn}</span><b>{effectivePrice(p)}</b></Link>)}</div>}<Link className="btn" to={`/menu/${slug}`}>رجوع للأقسام</Link></Page>;
}
export function MenuProduct() {
  const { slug, prods } = useMenu(); const { pid = '' } = useParams(); const nav = useNavigate(); const { lang } = useI18n();
  const p = prods.data?.find(x => x.id === pid); const [sizeId, setSizeId] = useState<string | undefined>(); const [addons, setAddons] = useState<string[]>([]); const [qty, setQty] = useState(1); const [notes, setNotes] = useState(''); const [msg, setMsg] = useState('');
  if (!p) return <Page title="المنتج"><Empty text="المنتج غير موجود." /></Page>;
  const total = lineTotal(p, sizeId, addons, qty);
  return <Page title={lang === 'ar' ? p.nameAr : p.nameEn}><Card>{p.imageUrl && <img className="prod-img" src={p.imageUrl} alt="" />}<p>{lang === 'ar' ? p.descAr : p.descEn}</p><p className="price">{effectivePrice(p)}</p>{msg && <div className="alert">{msg}</div>}
    {p.sizes.length > 0 && <Field label="الحجم"><select value={sizeId ?? ''} onChange={e => setSizeId(e.target.value || undefined)}><option value="">العادي</option>{p.sizes.map(s => <option key={s.id} value={s.id}>{s.nameAr} (+{s.priceDelta})</option>)}</select></Field>}
    {p.addons.map(a => <label key={a.id} className="check"><input type="checkbox" checked={addons.includes(a.id)} onChange={e => setAddons(prev => e.target.checked ? [...prev, a.id] : prev.filter(x => x !== a.id))} /> {a.nameAr} (+{a.price}){a.required ? ' *' : ''}</label>)}
    <Field label="الكمية"><input type="number" min={1} value={qty} onChange={e => setQty(Number(e.target.value))} /></Field><Field label="ملاحظات"><textarea value={notes} onChange={e => setNotes(e.target.value)} /></Field>
    <button className="btn gold full" onClick={() => { const err = validateAddons(p, addons); if (err) { setMsg(err); return; } const item: CartItem = { productId: p.id, nameAr: p.nameAr, nameEn: p.nameEn, unitPrice: effectivePrice(p), sizeId, sizeName: p.sizes.find(s => s.id === sizeId)?.nameAr, addonIds: addons, addonNames: p.addons.filter(a => addons.includes(a.id)).map(a => a.nameAr), quantity: qty, notes, lineTotal: total }; saveCart(slug, [...loadCart(slug), item]); nav(`/menu/${slug}/cart`); }}>إضافة للسلة — {total}</button></Card></Page>;
}
export function MenuCart() {
  const { slug, rest } = useMenu(); const [items, setItems] = useState<CartItem[]>(() => loadCart(slug)); const [form, setForm] = useState<Record<string, string>>({ fulfillment: 'delivery', paymentMethod: 'cash' }); const [msg, setMsg] = useState('');
  const subtotal = useMemo(() => items.reduce((s, i) => s + i.lineTotal, 0), [items]); const fee = form.fulfillment === 'delivery' ? (rest.data?.deliveryFee ?? 0) : 0;
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  const submit = async () => { if (!rest.data) return; try { const res = await api.createOrder({ restaurantId: rest.data.id, items: items.map(i => ({ productId: i.productId, sizeId: i.sizeId, addonIds: i.addonIds, quantity: i.quantity, notes: i.notes })), customer: { name: form.name, phone: form.phone, address: form.address, notes: form.notes }, fulfillment: form.fulfillment, paymentMethod: form.paymentMethod }); saveCart(slug, []); setItems([]); setMsg(`تم إنشاء الطلب ${res.orderNumber}. افتح واتساب لإرساله للمطعم.`); window.open(res.whatsappUrl, '_blank'); } catch (e) { setMsg(e instanceof Error ? e.message : 'تعذر إنشاء الطلب. حاول مرة أخرى.'); } };
  return <Page title="السلة وإتمام الطلب">{msg && <div className="alert ok">{msg}</div>}{items.length === 0 ? <Empty text="السلة فارغة." /> : <>
    <div className="list">{items.map((i, idx) => <Card key={idx}><div className="row between"><div><h3>{i.nameAr}</h3><p>{i.sizeName ?? ''} {i.addonNames.join('، ')} ×{i.quantity}</p></div><b>{i.lineTotal}</b></div><button className="btn danger" onClick={() => { const next = items.filter((_, j) => j !== idx); setItems(next); saveCart(slug, next); }}>حذف</button></Card>)}</div>
    <Card><p>المجموع: {subtotal}</p><p>التوصيل: {fee}</p><p className="price">الإجمالي: {subtotal + fee}</p>
      <Field label="الاسم"><input required onChange={e => set('name', e.target.value)} /></Field><Field label="رقم الجوال"><input required onChange={e => set('phone', e.target.value)} /></Field>
      <Field label="طريقة الاستلام"><select value={form.fulfillment} onChange={e => set('fulfillment', e.target.value)}><option value="delivery">توصيل</option><option value="pickup">استلام</option></select></Field>
      {form.fulfillment === 'delivery' && <Field label="العنوان"><input required onChange={e => set('address', e.target.value)} /></Field>}
      <Field label="الدفع"><select value={form.paymentMethod} onChange={e => set('paymentMethod', e.target.value)}><option value="cash">كاش</option>{rest.data?.country === 'EG' ? <option value="instapay">إنستاباي</option> : <option value="mada">شبكة</option>}</select></Field>
      <Field label="ملاحظات"><textarea onChange={e => set('notes', e.target.value)} /></Field>
      <button className="btn gold full" onClick={() => void submit()}>تأكيد الطلب وإرساله واتساب</button></Card></>}
    <Link className="btn" to={`/menu/${slug}`}>متابعة التصفح</Link></Page>;
}
