import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import fs from 'node:fs';
const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
const email = process.env.OWNER_EMAIL;
const password = process.env.OWNER_PASSWORD;
if (!keyPath || !email || !password) { console.error('Set GOOGLE_APPLICATION_CREDENTIALS, OWNER_EMAIL, OWNER_PASSWORD'); process.exit(1); }
initializeApp({ credential: cert(JSON.parse(fs.readFileSync(keyPath, 'utf8'))) });
const auth = getAuth(); const db = getFirestore();
let user; try { user = await auth.getUserByEmail(email); } catch { user = await auth.createUser({ email, password, displayName: 'SHAHINO AI Owner' }); }
await auth.setCustomUserClaims(user.uid, { role: 'OWNER' });
await db.doc(`platformAdmins/${user.uid}`).set({ email, createdAt: FieldValue.serverTimestamp() });
await db.doc(`users/${user.uid}`).set({ email, displayName: 'SHAHINO AI Owner', role: 'OWNER', permissions: [], disabled: false, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
console.log('Owner ready:', user.uid);
