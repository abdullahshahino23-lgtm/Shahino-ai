import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
initializeApp();
const db = getFirestore();
const auth = getAuth();
type Role = 'OWNER' | 'RESTAURANT_ADMIN' | 'EMPLOYEE';
async function caller(uid?: string) {
  if (!uid) throw new HttpsError('unauthenticated', 'تسجيل الدخول مطلوب.');
  const snap = await db.doc(`users/${uid}`).get();
  const adminSnap = await db.doc(`platformAdmins/${uid}`).get();
  if (adminSnap.exists) return { uid, role: 'OWNER' as Role, restaurantId: undefined, permissions: [] as string[], disabled: false };
  if (!snap.exists) throw new HttpsError('permission-denied', 'لا توجد صلاحيات لهذا الحساب.');
  const data = snap.data() as { role: Role; restaurantId?: string; permissions?: string[]; disabled?: boolean };
  if (data.disabled) throw new HttpsError('permission-denied', 'الحساب موقوف.');
  return { uid, role: data.role, restaurantId: data.restaurantId, permissions: data.permissions ?? [], disabled: false };
}
async function requireOwner(uid?: string) { const c = await caller(uid); if (c.role !== 'OWNER') throw new HttpsError('permission-denied', 'صلاحية المالك مطلوبة.'); return c; }
async function audit(actorUid: string, action: string, entity: string, entityId: string, details: Record<string, unknown> = {}) {
  await db.collection('auditLogs').add({ actorUid, action, entity, entityId, details, createdAt: FieldValue.serverTimestamp() });
}
async function notify(payload: Record<string, unknown>) { await db.collection('notifications').add({ ...payload, readBy: [], createdAt: FieldValue.serverTimestamp() }); }
export const createRestaurantWithAdmin = onCall(async req => {
  const c = await requireOwner(req.auth?.uid); const d = req.data as Record<string, string>;
  for (const k of ['nameAr','nameEn','slug','adminEmail','adminPassword']) if (!d[k]) throw new HttpsError('invalid-argument', `حقل مطلوب: ${k}`);
  const slugSnap = await db.collection('restaurants').where('slug', '==', d.slug).limit(1).get();
  if (!slugSnap.empty) throw new HttpsError('already-exists', 'الرابط المختصر مستخدم بالفعل.');
  const user = await auth.createUser({ email: d.adminEmail, password: d.adminPassword, displayName: d.adminName || d.nameAr });
  const ref = db.collection('restaurants').doc();
  const batch = db.batch(); const now = FieldValue.serverTimestamp();
  batch.set(ref, { nameAr: d.nameAr, nameEn: d.nameEn, slug: d.slug, status: 'active', country: d.country || 'SA', currency: d.country === 'EG' ? 'EGP' : 'SAR', phone: d.phone || '', whatsapp: d.whatsapp || '', address: d.address || '', deliveryFee: Number(d.deliveryFee || 0), subscriptionStatus: 'PENDING', subscriptionEndAt: null, createdAt: now, updatedAt: now, createdBy: c.uid });
  batch.set(db.doc(`users/${user.uid}`), { email: d.adminEmail, displayName: d.adminName || d.nameAr, role: 'RESTAURANT_ADMIN', restaurantId: ref.id, permissions: ['manage_orders','manage_products','view_reports','manage_branches'], disabled: false, createdAt: now, updatedAt: now, createdBy: c.uid });
  batch.set(db.doc(`restaurants/${ref.id}/employees/${user.uid}`), { uid: user.uid, email: d.adminEmail, role: 'RESTAURANT_ADMIN', createdAt: now });
  await batch.commit();
  await auth.setCustomUserClaims(user.uid, { role: 'RESTAURANT_ADMIN', restaurantId: ref.id });
  await audit(c.uid, 'create_restaurant', 'restaurant', ref.id, { slug: d.slug });
  return { restaurantId: ref.id, adminUid: user.uid };
});
export const createEmployee = onCall(async req => {
  const c = await caller(req.auth?.uid); const d = req.data as Record<string, unknown>;
  const restaurantId = String(d.restaurantId || '');
  if (!(c.role === 'OWNER' || (c.role === 'RESTAURANT_ADMIN' && c.restaurantId === restaurantId))) throw new HttpsError('permission-denied', 'غير مصرح بإنشاء موظف لهذا المطعم.');
  const user = await auth.createUser({ email: String(d.email), password: String(d.password), displayName: String(d.displayName || '') });
  const permissions = Array.isArray(d.permissions) ? d.permissions.map(String) : [];
  const now = FieldValue.serverTimestamp(); const batch = db.batch();
  batch.set(db.doc(`users/${user.uid}`), { email: String(d.email), displayName: String(d.displayName || ''), role: 'EMPLOYEE', restaurantId, permissions, disabled: false, createdAt: now, updatedAt: now, createdBy: c.uid });
  batch.set(db.doc(`restaurants/${restaurantId}/employees/${user.uid}`), { uid: user.uid, email: String(d.email), role: 'EMPLOYEE', permissions, createdAt: now });
  await batch.commit(); await auth.setCustomUserClaims(user.uid, { role: 'EMPLOYEE', restaurantId });
  await audit(c.uid, 'create_employee', 'user', user.uid, { restaurantId });
  return { uid: user.uid };
});
export const setUserDisabled = onCall(async req => {
  const c = await caller(req.auth?.uid); const uid = String(req.data.uid); const disabled = Boolean(req.data.disabled);
  const target = await db.doc(`users/${uid}`).get(); if (!target.exists) throw new HttpsError('not-found', 'المستخدم غير موجود.');
  const td = target.data() as { restaurantId?: string; role: string };
  if (!(c.role === 'OWNER' || (c.role === 'RESTAURANT_ADMIN' && td.restaurantId === c.restaurantId && td.role === 'EMPLOYEE'))) throw new HttpsError('permission-denied', 'غير مصرح.');
  await auth.updateUser(uid, { disabled }); await db.doc(`users/${uid}`).update({ disabled, updatedAt: FieldValue.serverTimestamp() });
  await audit(c.uid, disabled ? 'disable_user' : 'enable_user', 'user', uid, {});
  return { ok: true };
});
export const updateUserPermissions = onCall(async req => {
  const c = await caller(req.auth?.uid); const uid = String(req.data.uid); const permissions = (req.data.permissions as string[]).map(String);
  const target = await db.doc(`users/${uid}`).get(); const td = target.data() as { restaurantId?: string; role: string };
  if (!(c.role === 'OWNER' || (c.role === 'RESTAURANT_ADMIN' && td.restaurantId === c.restaurantId && td.role === 'EMPLOYEE'))) throw new HttpsError('permission-denied', 'غير مصرح.');
  await db.doc(`users/${uid}`).update({ permissions, updatedAt: FieldValue.serverTimestamp() }); await audit(c.uid, 'update_permissions', 'user', uid, { permissions }); return { ok: true };
});
export const setRestaurantStatus = onCall(async req => {
  const c = await requireOwner(req.auth?.uid); const rid = String(req.data.restaurantId); const status = String(req.data.status);
  await db.doc(`restaurants/${rid}`).update({ status, updatedAt: FieldValue.serverTimestamp() }); await audit(c.uid, 'set_restaurant_status', 'restaurant', rid, { status }); return { ok: true };
});
export const seedDefaultPlans = onCall(async req => {
  const c = await requireOwner(req.auth?.uid);
  const plans = [
    { name: 'BASIC', setupFee: 299, monthlyFee: 99, durationDays: 30, maxBranches: 1, maxEmployees: 3, maxProducts: 100, features: ['منيو رقمي', 'طلبات واتساب', 'QR'], active: true },
    { name: 'PROFESSIONAL', setupFee: 499, monthlyFee: 199, durationDays: 30, maxBranches: 3, maxEmployees: 10, maxProducts: 500, features: ['كل مزايا BASIC', 'فروع متعددة', 'تقارير'], active: true },
    { name: 'BUSINESS', setupFee: 799, monthlyFee: 349, durationDays: 30, maxBranches: 10, maxEmployees: 50, maxProducts: 5000, features: ['كل مزايا PROFESSIONAL', 'دعم أولوية'], active: true }
  ];
  for (const p of plans) { const existing = await db.collection('plans').where('name', '==', p.name).limit(1).get(); if (existing.empty) await db.collection('plans').add({ ...p, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: c.uid }); }
  await audit(c.uid, 'seed_plans', 'plan', 'default', {}); return { ok: true };
});
export const reviewPayment = onCall(async req => {
  const c = await requireOwner(req.auth?.uid); const paymentId = String(req.data.paymentId); const approve = Boolean(req.data.approve); const rejectReason = String(req.data.rejectReason || '');
  const result = await db.runTransaction(async tx => {
    const payRef = db.doc(`payments/${paymentId}`); const paySnap = await tx.get(payRef); if (!paySnap.exists) throw new HttpsError('not-found', 'الدفع غير موجود.');
    const pay = paySnap.data() as { status: string; restaurantId: string; planId: string; amount: number };
    if (pay.status !== 'PENDING') throw new HttpsError('failed-precondition', 'تمت مراجعة هذا الدفع بالفعل.');
    if (!approve) { tx.update(payRef, { status: 'REJECTED', rejectReason, reviewedBy: c.uid, reviewedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() }); return { status: 'REJECTED', restaurantId: pay.restaurantId }; }
    const planSnap = await tx.get(db.doc(`plans/${pay.planId}`)); if (!planSnap.exists) throw new HttpsError('not-found', 'الباقة غير موجودة.');
    const plan = planSnap.data() as { durationDays: number };
    const subs = await tx.get(db.collection('subscriptions').where('restaurantId', '==', pay.restaurantId).orderBy('endAt', 'desc').limit(1));
    const nowMs = Date.now(); let startMs = nowMs;
    if (!subs.empty) { const end = (subs.docs[0].data().endAt as Timestamp | undefined)?.toMillis() ?? 0; if (end > nowMs) startMs = end; }
    const endMs = startMs + plan.durationDays * 86400000;
    const subRef = db.collection('subscriptions').doc();
    tx.set(subRef, { restaurantId: pay.restaurantId, planId: pay.planId, status: 'ACTIVE', startAt: Timestamp.fromMillis(startMs), endAt: Timestamp.fromMillis(endMs), createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: c.uid });
    tx.update(payRef, { status: 'APPROVED', reviewedBy: c.uid, reviewedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    tx.update(db.doc(`restaurants/${pay.restaurantId}`), { subscriptionStatus: 'ACTIVE', subscriptionEndAt: Timestamp.fromMillis(endMs), updatedAt: FieldValue.serverTimestamp() });
    return { status: 'APPROVED', restaurantId: pay.restaurantId, subscriptionId: subRef.id };
  });
  await audit(c.uid, approve ? 'approve_payment' : 'reject_payment', 'payment', paymentId, result);
  await notify({ title: approve ? 'تم تفعيل الاشتراك' : 'تم رفض إثبات الدفع', body: approve ? 'تم قبول الدفع وتفعيل اشتراك مطعمك.' : (rejectReason || 'تم رفض إثبات الدفع.'), restaurantId: result.restaurantId });
  return result;
});
interface OrderItemInput { productId: string; sizeId?: string; addonIds?: string[]; quantity: number; notes?: string; }
export const createOrder = onCall(async req => {
  const d = req.data as { restaurantId: string; items: OrderItemInput[]; customer: { name: string; phone: string; address?: string; notes?: string }; fulfillment: 'delivery'|'pickup'; paymentMethod: string };
  if (!d.restaurantId || !Array.isArray(d.items) || d.items.length === 0) throw new HttpsError('invalid-argument', 'بيانات الطلب ناقصة.');
  if (!d.customer?.name || !d.customer?.phone) throw new HttpsError('invalid-argument', 'اسم العميل ورقم الجوال مطلوبان.');
  if (d.fulfillment === 'delivery' && !d.customer.address) throw new HttpsError('invalid-argument', 'العنوان مطلوب للتوصيل.');
  const restSnap = await db.doc(`restaurants/${d.restaurantId}`).get(); if (!restSnap.exists) throw new HttpsError('not-found', 'المطعم غير موجود.');
  const rest = restSnap.data() as { status: string; subscriptionStatus?: string; deliveryFee?: number; whatsapp?: string; nameAr?: string };
  if (rest.status !== 'active') throw new HttpsError('failed-precondition', 'المطعم موقوف.');
  if (!['ACTIVE','EXPIRING'].includes(rest.subscriptionStatus ?? '')) throw new HttpsError('failed-precondition', 'اشتراك المطعم غير نشط.');
  const since = Timestamp.fromMillis(Date.now() - 10 * 60000);
  const recent = await db.collection('orders').where('customer.phone', '==', d.customer.phone).where('createdAt', '>=', since).limit(6).get();
  if (recent.size >= 5) throw new HttpsError('resource-exhausted', 'طلبات كثيرة خلال وقت قصير. حاول لاحقًا.');
  let subtotal = 0; const items = [];
  for (const item of d.items) {
    const pSnap = await db.doc(`restaurants/${d.restaurantId}/products/${item.productId}`).get(); if (!pSnap.exists) throw new HttpsError('not-found', 'منتج غير موجود.');
    const p = pSnap.data() as { nameAr: string; nameEn: string; price: number; discountPrice?: number | null; available: boolean; sizes?: { id: string; nameAr: string; priceDelta: number }[]; addons?: { id: string; nameAr: string; price: number; required: boolean; min: number; max: number }[] };
    if (!p.available) throw new HttpsError('failed-precondition', `المنتج غير متاح: ${p.nameAr}`);
    const addonIds = item.addonIds ?? [];
    for (const a of p.addons ?? []) { const count = addonIds.filter(x => x === a.id).length; if (a.required && count < Math.max(1, a.min)) throw new HttpsError('invalid-argument', `اختيار مطلوب: ${a.nameAr}`); if (count > a.max) throw new HttpsError('invalid-argument', `تجاوز الحد: ${a.nameAr}`); }
    const base = p.discountPrice != null && p.discountPrice > 0 && p.discountPrice < p.price ? p.discountPrice : p.price;
    const size = (p.sizes ?? []).find(s => s.id === item.sizeId);
    const addonsTotal = (p.addons ?? []).filter(a => addonIds.includes(a.id)).reduce((s, a) => s + a.price, 0);
    const qty = Math.max(1, Math.min(99, Number(item.quantity || 1)));
    const lineTotal = Math.round((base + (size?.priceDelta ?? 0) + addonsTotal) * qty * 100) / 100;
    subtotal += lineTotal;
    items.push({ productId: item.productId, nameAr: p.nameAr, nameEn: p.nameEn, unitPrice: base, sizeId: item.sizeId ?? null, sizeName: size?.nameAr ?? null, addonIds, addonNames: (p.addons ?? []).filter(a => addonIds.includes(a.id)).map(a => a.nameAr), quantity: qty, notes: item.notes ?? '', lineTotal });
  }
  const deliveryFee = d.fulfillment === 'delivery' ? Number(rest.deliveryFee ?? 0) : 0;
  const total = Math.round((subtotal + deliveryFee) * 100) / 100;
  const orderNumber = `MT-${Date.now().toString(36).toUpperCase()}`;
  const ref = await db.collection('orders').add({ orderNumber, restaurantId: d.restaurantId, items, subtotal, deliveryFee, total, status: 'NEW', customer: d.customer, fulfillment: d.fulfillment, paymentMethod: d.paymentMethod || 'cash', createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
  await notify({ title: 'طلب جديد', body: `طلب جديد ${orderNumber} بقيمة ${total}`, restaurantId: d.restaurantId });
  const lines = [`طلب جديد ${orderNumber}`, `المطعم: ${rest.nameAr ?? ''}`, ...items.map(i => `- ${i.nameAr} ×${i.quantity} = ${i.lineTotal}`), `الإجمالي: ${total}`, `العميل: ${d.customer.name} ${d.customer.phone}`, d.fulfillment === 'delivery' ? `العنوان: ${d.customer.address}` : 'استلام من المطعم'];
  const whatsappUrl = `https://wa.me/${String(rest.whatsapp ?? '').replace(/\D/g, '')}?text=${encodeURIComponent(lines.join('\n'))}`;
  return { orderId: ref.id, orderNumber, whatsappUrl, total };
});
export const updateOrderStatus = onCall(async req => {
  const c = await caller(req.auth?.uid); const orderId = String(req.data.orderId); const status = String(req.data.status);
  const ref = db.doc(`orders/${orderId}`); const snap = await ref.get(); if (!snap.exists) throw new HttpsError('not-found', 'الطلب غير موجود.');
  const order = snap.data() as { restaurantId: string };
  if (!(c.role === 'OWNER' || c.restaurantId === order.restaurantId)) throw new HttpsError('permission-denied', 'غير مصرح.');
  if (c.role === 'EMPLOYEE' && !c.permissions.includes('manage_orders')) throw new HttpsError('permission-denied', 'لا تملك صلاحية إدارة الطلبات.');
  await ref.update({ status, updatedAt: FieldValue.serverTimestamp() }); await audit(c.uid, 'update_order_status', 'order', orderId, { status });
  await notify({ title: 'تحديث طلب', body: `حالة الطلب الآن ${status}`, restaurantId: order.restaurantId });
  return { ok: true };
});
export const sendPlatformNotification = onCall(async req => {
  const c = await requireOwner(req.auth?.uid); const d = req.data as Record<string, string>;
  await notify({ title: d.title, body: d.body, audience: d.audience || 'all', restaurantId: d.restaurantId || null, createdBy: c.uid });
  await audit(c.uid, 'send_notification', 'notification', 'new', { title: d.title }); return { ok: true };
});
export const onNotificationCreated = onDocumentCreated('notifications/{id}', async event => {
  const data = event.data?.data() as { title: string; body: string; restaurantId?: string; audienceUid?: string } | undefined; if (!data) return;
  const tokens: string[] = [];
  const usersSnap = data.audienceUid ? await db.collection('users').where('__name__', '==', data.audienceUid).get() : data.restaurantId ? await db.collection('users').where('restaurantId', '==', data.restaurantId).get() : await db.collection('users').get();
  for (const u of usersSnap.docs) { const t = await u.ref.collection('fcmTokens').get(); t.docs.forEach(d => tokens.push(d.id)); }
  if (tokens.length) await getMessaging().sendEachForMulticast({ tokens, notification: { title: data.title, body: data.body } });
});
export const subscriptionReminders = onSchedule('every day 09:00', async () => {
  const settings = (await db.doc('systemSettings/main').get()).data() as { graceDays?: number } | undefined; const grace = settings?.graceDays ?? 3;
  const subs = await db.collection('subscriptions').where('status', 'in', ['ACTIVE', 'EXPIRING']).get(); const now = Date.now();
  for (const s of subs.docs) {
    const data = s.data() as { restaurantId: string; endAt?: Timestamp }; const end = data.endAt?.toMillis() ?? 0; const days = Math.ceil((end - now) / 86400000);
    if ([7, 3, 1, 0].includes(days)) await notify({ title: 'تنبيه انتهاء الاشتراك', body: `يتبقى ${days} يوم على انتهاء اشتراك مطعمك.`, restaurantId: data.restaurantId });
    if (days <= 7 && days >= 0) { await s.ref.update({ status: 'EXPIRING', updatedAt: FieldValue.serverTimestamp() }); await db.doc(`restaurants/${data.restaurantId}`).update({ subscriptionStatus: 'EXPIRING' }); }
    if (now > end + grace * 86400000) { await s.ref.update({ status: 'EXPIRED', updatedAt: FieldValue.serverTimestamp() }); await db.doc(`restaurants/${data.restaurantId}`).update({ subscriptionStatus: 'EXPIRED' }); }
  }
});
