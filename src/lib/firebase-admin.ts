import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { getAuth } from 'firebase-admin/auth'
import type { App } from 'firebase-admin/app'
import type { Firestore } from 'firebase-admin/firestore'
import type { Auth } from 'firebase-admin/auth'

let _app: App | null = null
let _db: Firestore | null = null
let _auth: Auth | null = null

function getAdminApp(): App {
  if (_app) return _app
  if (getApps().length > 0) {
    _app = getApp()
    return _app
  }
  const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT
  if (!serviceAccount) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT environment variable is not set')
  }
  const parsed = JSON.parse(Buffer.from(serviceAccount, 'base64').toString('utf-8'))
  _app = initializeApp({
    credential: cert(parsed),
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  })
  return _app
}

export function getAdminDb(): Firestore {
  if (!_db) _db = getFirestore(getAdminApp())
  return _db
}

export function getAdminAuth(): Auth {
  if (!_auth) _auth = getAuth(getAdminApp())
  return _auth
}

// These are kept for import compatibility — they are lazy function wrappers not eagerly evaluated values.
// Named exports as getters so module-level code doesn't trigger initialization.
// Use getAdminDb() / getAdminAuth() directly in route handlers for clarity.
export { getAdminDb as adminDbFn, getAdminAuth as adminAuthFn }
