/**
 * One-shot dev script: creates a super_admin Firebase Auth user + Firestore docs.
 * Usage: node scripts/create-admin.mjs
 *
 * Reads FIREBASE_SERVICE_ACCOUNT and NEXT_PUBLIC_FIREBASE_PROJECT_ID from .env.local
 */

import { readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))

// ── Config — change these ───────────────────────────────────────────────────
const ADMIN_EMAIL    = 'admin@muskaan.dev'
const ADMIN_PASSWORD = 'Muskaan@2025'
const ADMIN_NAME     = 'Super Admin'
// ────────────────────────────────────────────────────────────────────────────

// Load .env.local manually
const envPath = resolve(__dirname, '..', '.env.local')
const envLines = readFileSync(envPath, 'utf-8').split('\n')
for (const line of envLines) {
  const [key, ...rest] = line.split('=')
  if (key && rest.length) process.env[key.trim()] = rest.join('=').trim()
}

const { initializeApp, cert, getApps } = await import('firebase-admin/app')
const { getAuth }      = await import('firebase-admin/auth')
const { getFirestore } = await import('firebase-admin/firestore')

const serviceAccount = JSON.parse(
  Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT, 'base64').toString('utf-8')
)

const app = getApps().length
  ? (await import('firebase-admin/app')).getApp()
  : initializeApp({ credential: cert(serviceAccount), projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID })

const auth = getAuth(app)
const db   = getFirestore(app)

const now = new Date().toISOString()

// Ensure practices/default exists
const practiceRef = db.doc('practices/default')
if (!(await practiceRef.get()).exists) {
  await practiceRef.set({
    id: 'default', name: 'Muskaan Platform',
    subscription: 'active', createdBy: 'system',
    createdAt: now, updatedAt: now,
  })
  console.log('✓ Created practices/default')
}

// Create or update Auth user
let uid
try {
  const existing = await auth.getUserByEmail(ADMIN_EMAIL)
  uid = existing.uid
  await auth.updateUser(uid, { password: ADMIN_PASSWORD, displayName: ADMIN_NAME })
  console.log(`✓ Updated existing Auth user (${uid})`)
} catch {
  const user = await auth.createUser({
    email: ADMIN_EMAIL, password: ADMIN_PASSWORD,
    displayName: ADMIN_NAME, emailVerified: true,
  })
  uid = user.uid
  console.log(`✓ Created Auth user (${uid})`)
}

// Write Firestore docs
await db.doc(`users/${uid}`).set({
  uid, email: ADMIN_EMAIL, displayName: ADMIN_NAME,
  role: 'super_admin', status: 'active', practiceId: 'default',
  createdAt: now, updatedAt: now,
}, { merge: true })

await db.doc(`userRoles/role_${uid}`).set({
  uid, role: 'super_admin', practiceId: 'default', createdAt: now,
}, { merge: true })

console.log('\n✅ Super admin ready!\n')
console.log(`  Email:    ${ADMIN_EMAIL}`)
console.log(`  Password: ${ADMIN_PASSWORD}`)
console.log('\nLog in at http://localhost:3003/login')
console.log('Change your password after first login.\n')
process.exit(0)
