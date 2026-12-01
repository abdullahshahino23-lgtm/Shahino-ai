import { collection, doc, getDoc, getDocs, query, where, orderBy, limit, addDoc, updateDoc, deleteDoc, setDoc, serverTimestamp, Timestamp, runTransaction } from 'firebase/firestore';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { db, firebaseConfig } from '../firebase/config';
import { lineTotal, validateAddons, slugify } from '../utils/pricing';
import type { Restaurant, Category, Product, Plan, Subscription, Payment, Order, Branch, AppUser, AppNotification, SystemSettings } from '../types';
const stamp = () => ({ updatedAt: serverTimestamp() });
async function createAuthUser(email: string, password: string): Promise<string> {
  const secondary = initializeApp(firebaseConfig, 'secondary-' + Date.now());
  try {
    const cred = await createUserWithEmailAndPassword(getAuth(secondary), email, password);
    await signOut(getAuth(secondary));
    return cred.user.uid;
  } finally { await deleteApp(secondary); }
}
export async function listRestaurants(): Promise<Restaurant[]> {
  const snap = await getDocs(query(collection(db, 'restaurants'), orderBy('createdAt', 'desc'), limit(200)));
  return snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<Restaurant,'id'>) }));
}
export async function getRestaurant(id: string): Promise<Restaurant | null> {
  const s = await getDoc(doc(db, 'restaurants', id)); return s.exists() ? ({ id: s.id, ...(s.data() as Omit<Restaurant,'id'>) }) : null;
}
export async function getRestaurantBySlug(slug: string): Promise<Restaurant | null> {
  const snap = await getDocs(query(collection(db, 'restaurants'), where('slug', '==', slug), where('status', '==', 'active'), limit(1)));
  return snap.empty ? null : ({ id: snap.docs[0].id, ...(snap.docs[0].data() as Omit<Restaurant,'id'>) });
}
export async function updateRestaurant(id: string, data: Partial<Restaurant>) { await updateDoc(doc(db, 'restaurants', id), { ...data, ...stamp() }); }
export async function setRestaurantStatus(id: string, status: 'active'|'suspended') { await updateDoc(doc(db, 'restaurants', id), { status, ...stamp() }); }
export async function createRestaurantWithAdmin(payload: Record<string, unknown>) {
  const slug = slugify(String(payload.slug || payload.nameEn || payload.nameAr || ''));
  const existing = await getDocs(query(collection(db, 'restaurants'), where('slug', '==', slug), limit(1)));
  if (!existing.empty) throw new Error('هذا الرابط المختصر مستخدم بالفعل.');
  const adminUid = await createAuthUser(String(payload.adminEmail), String(payload.adminPassword));
  const ref = await addDoc(collection(db, 'restaurants'), {
    nameAr: payload.nameAr, nameEn: payload.nameEn, slug, status: 'active',
    country: payload.country || 'SA', currency: payload.country === 'EG' ? 'EGP' : 'SAR',
    phone: payload.phone, whatsapp: payload.whatsapp, address: payload.address || '',
    deliveryFee: Number(payload.deliveryFee || 0), subscriptionStatus: 'PENDING',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  await setDoc(doc(db, 'users', adminUid), { uid: adminUid, email: payload.adminEmail, displayName: payload.adminName || '', role: 'RESTAURANT_ADMIN', restaurantId: ref.id, permissions: [], disabled: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  return { restaurantId: ref.id, adminUid };
}
export async function createEmployee(payload: Record<string, unknown>) {
  const uid = await createAuthUser(String(payload.email), String(payload.password));
  await setDoc(doc(db, 'users', uid), { uid, email: payload.email, displayName: payload.displayName || '', role: 'EMPLOYEE', restaurantId: payload.restaurantId, permissions: payload.permissions || [], disabled: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}
export async function setUserDisabled(uid: string, disabled: boolean) { await updateDoc(doc(db, 'users', uid), { disabled, ...stamp() }); }
export async function updateUserPermissions(uid: string, permissions: string[]) { await updateDoc(doc(db, 'users', uid), { permissions, ...stamp() }); }
export async function listUsers(): Promise<AppUser[]> { const s = await getDocs(collection(db, 'users')); return s.docs.map(d => ({ uid: d.id, ...(d.data() as Omit<AppUser,'uid'>) })); }
export async function listSub<T>(rid: string, name: string): Promise<T[]> {
  const s = await getDocs(query(collection(db, 'restaurants', rid, name), orderBy('sortOrder', 'asc')));
  return s.docs.map(d => ({ id: d.id, ...(d.data() as object) })) as T[];
}
export async function listBranches(rid: string): Promise<Branch[]> { const s = await getDocs(collection(db, 'restaurants', rid, 'branches')); return s.docs.map(d => ({ id: d.id, ...(d.data() as Omit<Branch,'id'>) })); }
export async function saveBranch(rid: string, b: Partial<Branch> & { id?: string }) {
  if (b.id) await updateDoc(doc(db, 'restaurants', rid, 'branches', b.id), { ...b, ...stamp() });
  else await addDoc(collection(db, 'restaurants', rid, 'branches'), { ...b, createdAt: serverTimestamp(), ...stamp() });
}
export async function deleteBranch(rid: string, id: string) { await deleteDoc(doc(db, 'restaurants', rid, 'branches', id)); }
export async function saveCategory(rid: string, c: Partial<Category> & { id?: string }) {
  if (c.id) await updateDoc(doc(db, 'restaurants', rid, 'categories', c.id), { ...c, ...stamp() });
  else await addDoc(collection(db, 'restaurants', rid, 'categories'), { ...c, createdAt: serverTimestamp(), ...stamp() });
}
export async function deleteCategory(rid: string, id: string) { await deleteDoc(doc(db, 'restaurants', rid, 'categories', id)); }
export async function saveProduct(rid: string, p: Partial<Product> & { id?: string }) {
  if (p.id) await updateDoc(doc(db, 'restaurants', rid, 'products', p.id), { ...p, ...stamp() });
  else await addDoc(collection(db, 'restaurants', rid, 'products'), { ...p, createdAt: serverTimestamp(), ...stamp() });
}
export async function deleteProduct(rid: string, id: string) { await deleteDoc(doc(db, 'restaurants', rid, 'products', id)); }
export async function uploadImage(_path: string, file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 800 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.8);
}
export async function listPlans(): Promise<Plan[]> {
  try { const s = await getDocs(collection(db, 'plans')); return s.docs.map(d => ({ id: d.id, ...(d.data() as Omit<Plan,'id'>) })); }
  catch { const s = await getDocs(query(collection(db, 'plans'), where('active', '==', true))); return s.docs.map(d => ({ id: d.id, ...(d.data() as Omit<Plan,'id'>) })); }
}
export async function savePlan(p: Partial<Plan> & { id?: string }) {
  if (p.id) await updateDoc(doc(db, 'plans', p.id), { ...p, ...stamp() });
  else await addDoc(collection(db, 'plans'), { ...p, createdAt: serverTimestamp(), ...stamp() });
}
export async function seedDefaultPlans() {
  const existing = await getDocs(collection(db, 'plans'));
  if (!existing.empty) return;
  const plans = [
    { name: 'BASIC', setupFee: 299, monthlyFee: 99, durationDays: 30, maxBranches: 1, maxEmployees: 3, maxProducts: 100, features: ['منيو رقمي', 'طلبات واتساب', 'QR'], active: true },
    { name: 'PROFESSIONAL', setupFee: 499, monthlyFee: 199, durationDays: 30, maxBranches: 3, maxEmployees: 10, maxProducts: 500, features: ['كل مزايا BASIC', 'فروع متعددة', 'تقارير'], active: true },
    { name: 'BUSINESS', setupFee: 799, monthlyFee: 349, durationDays: 30, maxBranches: 10, maxEmployees: 50, maxProducts: 5000, features: ['كل مزايا PROFESSIONAL', 'دعم أولوية'], active: true }
  ];
  for (const p of plans) await addDoc(collection(db, 'plans'), { ...p, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}
export async function listSubscriptions(): Promise<Subscription[]> { const s = await getDocs(query(collection(db, 'subscriptions'), orderBy('createdAt', 'desc'), limit(300))); return s.docs.map(d => ({ id: d.id, ...(d.data() as Omit<Subscription,'id'>) })); }
export async function listPayments(): Promise<Payment[]> { const s = await getDocs(query(collection(db, 'payments'), orderBy('createdAt', 'desc'), limit(300))); return s.docs.map(d => ({ id: d.id, ...(d.data() as Omit<Payment,'id'>) })); }
export async function createPayment(rid: string, planId: string, amount: number, method: string, file: File) {
  const url = await uploadImage(`payments/${rid}/${Date.now()}-${file.name}`, file);
  await addDoc(collection(db, 'payments'), { restaurantId: rid, planId, amount, method, receiptUrl: url, status: 'PENDING', createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}
export async function reviewPayment(paymentId: string, approve: boolean, rejectReason?: string) {
  await runTransaction(db, async tx => {
    const payRef = doc(db, 'payments', paymentId);
    const pay = await tx.get(payRef);
    if (!pay.exists()) throw new Error('الدفعة غير موجودة.');
    const p = pay.data() as Payment;
    if (p.status !== 'PENDING') throw new Error('تمت مراجعة هذه الدفعة من قبل.');
    const planSnap = await tx.get(doc(db, 'plans', p.planId));
    const durationDays = planSnap.exists() ? Number((planSnap.data() as Plan).durationDays || 30) : 30;
    const restRef = doc(db, 'restaurants', p.restaurantId);
    const rest = await tx.get(restRef);
    tx.update(payRef, { status: approve ? 'APPROVED' : 'REJECTED', rejectReason: rejectReason || '', reviewedAt: serverTimestamp(), updatedAt: serverTimestamp() });
    if (!approve) return;
    const now = Date.now();
    const currentEnd = rest.exists() && (rest.data() as Restaurant).subscriptionEndAt ? (rest.data() as Restaurant).subscriptionEndAt!.toMillis() : 0;
    const endAt = Timestamp.fromMillis(Math.max(now, currentEnd) + durationDays * 86400000);
    const subRef = doc(collection(db, 'subscriptions'));
    tx.set(subRef, { restaurantId: p.restaurantId, planId: p.planId, status: 'ACTIVE', startAt: Timestamp.fromMillis(now), endAt, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    tx.update(restRef, { subscriptionStatus: 'ACTIVE', subscriptionEndAt: endAt, updatedAt: serverTimestamp() });
  });
}
export async function listOrders(rid?: string): Promise<Order[]> {
  const q = rid ? query(collection(db, 'orders'), where('restaurantId', '==', rid), orderBy('createdAt', 'desc'), limit(200)) : query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(200));
  const s = await getDocs(q); return s.docs.map(d => ({ id: d.id, ...(d.data() as Omit<Order,'id'>) }));
}
export async function updateOrderStatus(orderId: string, status: string) { await updateDoc(doc(db, 'orders', orderId), { status, ...stamp() }); }
export async function createOrder(payload: Record<string, unknown>) {
  const rid = String(payload.restaurantId);
  const rest = await getRestaurant(rid);
  if (!rest || rest.status !== 'active') throw new Error('المطعم غير متاح حاليًا.');
  if (rest.subscriptionStatus !== 'ACTIVE' || (rest.subscriptionEndAt && rest.subscriptionEndAt.toMillis() < Date.now())) throw new Error('اشتراك المطعم غير مفعّل حاليًا.');
  const rawItems = payload.items as Array<Record<string, unknown>>;
  const items = [];
  let subtotal = 0;
  for (const raw of rawItems) {
    const pSnap = await getDoc(doc(db, 'restaurants', rid, 'products', String(raw.productId)));
    if (!pSnap.exists()) throw new Error('أحد المنتجات غير موجود.');
    const p = { id: pSnap.id, ...(pSnap.data() as Omit<Product,'id'>) } as Product;
    if (!p.available) throw new Error(`المنتج غير متاح: ${p.nameAr}`);
    const addonIds = (raw.addonIds as string[]) || [];
    const err = validateAddons(p, addonIds); if (err) throw new Error(err);
    const quantity = Math.max(1, Number(raw.quantity || 1));
    const total = lineTotal(p, raw.sizeId as string | undefined, addonIds, quantity);
    subtotal += total;
    const size = p.sizes.find(s => s.id === raw.sizeId);
    items.push({ productId: p.id, nameAr: p.nameAr, nameEn: p.nameEn, unitPrice: Math.round((total / quantity) * 100) / 100, sizeId: raw.sizeId || '', sizeName: size?.nameAr || '', addonIds, addonNames: p.addons.filter(a => addonIds.includes(a.id)).map(a => a.nameAr), quantity, notes: raw.notes || '', lineTotal: total });
  }
  const fulfillment = payload.fulfillment === 'pickup' ? 'pickup' : 'delivery';
  const deliveryFee = fulfillment === 'delivery' ? Number(rest.deliveryFee || 0) : 0;
  const total = Math.round((subtotal + deliveryFee) * 100) / 100;
  const orderNumber = 'M' + Date.now().toString().slice(-8);
  const cust = payload.customer as Record<string, string>;
  const ref = await addDoc(collection(db, 'orders'), { orderNumber, restaurantId: rid, items, subtotal: Math.round(subtotal * 100) / 100, deliveryFee, total, status: 'NEW', customer: { name: cust.name || '', phone: cust.phone || '', address: cust.address || '', notes: cust.notes || '' }, fulfillment, paymentMethod: payload.paymentMethod, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  const lines = items.map(i => `• ${i.nameAr}${i.sizeName ? ' (' + i.sizeName + ')' : ''} × ${i.quantity} = ${i.lineTotal}`).join('\n');
  const c = payload.customer as Record<string, string>;
  const text = `طلب جديد ${orderNumber}\n${lines}\nالمجموع: ${total} ${rest.currency}\nالاسم: ${c.name}\nالهاتف: ${c.phone}${fulfillment === 'delivery' ? '\nالعنوان: ' + (c.address || '') : '\nاستلام من المطعم'}`;
  const whatsappUrl = `https://wa.me/${String(rest.whatsapp).replace(/[^0-9]/g, '')}?text=${encodeURIComponent(text)}`;
  return { orderId: ref.id, orderNumber, whatsappUrl, total };
}
export async function listNotifications(): Promise<AppNotification[]> { const s = await getDocs(query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(100))); return s.docs.map(d => ({ id: d.id, ...(d.data() as Omit<AppNotification,'id'>) })); }
export async function sendNotification(payload: Record<string, unknown>) { await addDoc(collection(db, 'notifications'), { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }); }
export async function getSettings(): Promise<SystemSettings> { const s = await getDoc(doc(db, 'systemSettings', 'main')); return s.exists() ? (s.data() as SystemSettings) : { platformName: 'مطعمي', graceDays: 3 }; }
export async function saveSettings(data: Partial<SystemSettings>) { await setDoc(doc(db, 'systemSettings', 'main'), { ...data, updatedAt: serverTimestamp() }, { merge: true }); }
export async function listAudit() { const s = await getDocs(query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(200))); return s.docs.map(d => ({ id: d.id, ...(d.data() as Record<string, unknown>) })); }
export function tsToDate(v?: Timestamp | null): string { return v ? v.toDate().toLocaleString('ar-EG') : '—'; }
