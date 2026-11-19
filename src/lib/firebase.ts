import { initializeApp, getApps, getApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'
import { getStorage } from 'firebase/storage'

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}

// Firebase client SDK is browser-only. On the server these are null but they
// are never accessed there — all Firebase calls live inside useEffect / handlers.
const isBrowser = typeof window !== 'undefined'
const app     = isBrowser ? (getApps().length ? getApp() : initializeApp(firebaseConfig)) : null!
export const auth    = isBrowser ? getAuth(app)      : null!
export const db      = isBrowser ? getFirestore(app) : null!
export const storage = isBrowser ? getStorage(app)   : null!
export default app
