import { collection, doc, getDoc, getDocs, query, where, orderBy, limit, addDoc, updateDoc, deleteDoc, setDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { httpsCallable } from 'firebase/functions';
import { db, storage, functions } from '../firebase/config';
import type { Restaurant, Category, Product, Plan, Subscription, Payment, Order, Branch, AppUser, AppNotification, SystemSettings } from '../types';
const stamp = () => ({ updatedAt: serverTimestamp() });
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
export async function setRestaurantStatus(id: string, status: 'active'|'suspended') {
  const fn = httpsCallable(functions, 'setRestaurantStatus'); await fn({ restaurantId: id, status });
}
export async function createRestaurantWithAdmin(payload: Record<string, unknown>) {
  const fn = httpsCallable(functions, 'createRestaurantWithAdmin'); const res = await fn(payload); return res.data as { restaurantId: string; adminUid: string };
}
export async function createEmployee(payload: Record<string, unknown>) { const fn = httpsCallable(functions, 'createEmployee'); await fn(payload); }
export async function setUserDisabled(uid: string, disabled: boolean) { const fn = httpsCallable(functions, 'setUserDisabled'); await fn({ uid, disabled }); }
export async function updateUserPermissions(uid: string, permissions: string[]) { const fn = httpsCallable(functions, 'updateUserPermissions'); await fn({ uid, permissions }); }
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
export async function uploadImage(path: string, file: File): Promise<string> {
  const r = ref(storage, path); await uploadBytes(r, file); return getDownloadURL(r);
}
export async function listPlans(): Promise<Plan[]> { const s = await getDocs(collection(db, 'plans')); return s.docs.map(d => ({ id: d.id, ...(d.data() as Omit<Plan,'id'>) })); }
export async function savePlan(p: Partial<Plan> & { id?: string }) {
  if (p.id) await updateDoc(doc(db, 'plans', p.id), { ...p, ...stamp() });
  else await addDoc(collection(db, 'plans'), { ...p, createdAt: serverTimestamp(), ...stamp() });
}
export async function seedDefaultPlans() { const fn = httpsCallable(functions, 'seedDefaultPlans'); await fn({}); }
export async function listSubscriptions(): Promise<Subscription[]> { const s = await getDocs(query(collection(db, 'subscriptions'), orderBy('createdAt', 'desc'), limit(300))); return s.docs.map(d => ({ id: d.id, ...(d.data() as Omit<Subscription,'id'>) })); }
export async function listPayments(): Promise<Payment[]> { const s = await getDocs(query(collection(db, 'payments'), orderBy('createdAt', 'desc'), limit(300))); return s.docs.map(d => ({ id: d.id, ...(d.data() as Omit<Payment,'id'>) })); }
export async function createPayment(rid: string, planId: string, amount: number, method: string, file: File) {
  const url = await uploadImage(`payments/${rid}/${Date.now()}-${file.name}`, file);
  await addDoc(collection(db, 'payments'), { restaurantId: rid, planId, amount, method, receiptUrl: url, status: 'PENDING', createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}
export async function reviewPayment(paymentId: string, approve: boolean, rejectReason?: string) { const fn = httpsCallable(functions, 'reviewPayment'); await fn({ paymentId, approve, rejectReason }); }
export async function listOrders(rid?: string): Promise<Order[]> {
  const q = rid ? query(collection(db, 'orders'), where('restaurantId', '==', rid), orderBy('createdAt', 'desc'), limit(200)) : query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(200));
  const s = await getDocs(q); return s.docs.map(d => ({ id: d.id, ...(d.data() as Omit<Order,'id'>) }));
}
export async function updateOrderStatus(orderId: string, status: string) { const fn = httpsCallable(functions, 'updateOrderStatus'); await fn({ orderId, status }); }
export async function createOrder(payload: Record<string, unknown>) { const fn = httpsCallable(functions, 'createOrder'); const res = await fn(payload); return res.data as { orderId: string; orderNumber: string; whatsappUrl: string; total: number }; }
export async function listNotifications(): Promise<AppNotification[]> { const s = await getDocs(query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(100))); return s.docs.map(d => ({ id: d.id, ...(d.data() as Omit<AppNotification,'id'>) })); }
export async function sendNotification(payload: Record<string, unknown>) { const fn = httpsCallable(functions, 'sendPlatformNotification'); await fn(payload); }
export async function getSettings(): Promise<SystemSettings> { const s = await getDoc(doc(db, 'systemSettings', 'main')); return s.exists() ? (s.data() as SystemSettings) : { platformName: 'مطعمي', graceDays: 3 }; }
export async function saveSettings(data: Partial<SystemSettings>) { await setDoc(doc(db, 'systemSettings', 'main'), { ...data, updatedAt: serverTimestamp() }, { merge: true }); }
export async function listAudit() { const s = await getDocs(query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(200))); return s.docs.map(d => ({ id: d.id, ...(d.data() as Record<string, unknown>) })); }
export function tsToDate(v?: Timestamp | null): string { return v ? v.toDate().toLocaleString('ar-EG') : '—'; }
