import { initializeApp, getApps, getApp } from "firebase/app"
import { getAuth } from "firebase/auth"
import { getFirestore } from "firebase/firestore"

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}

const isFirebaseConfigured = !!process.env.NEXT_PUBLIC_FIREBASE_API_KEY

let app: ReturnType<typeof initializeApp> | null = null
let authInstance: ReturnType<typeof getAuth> | null = null
let dbInstance: ReturnType<typeof getFirestore> | null = null

function initializeFirebase() {
  if (!isFirebaseConfigured) return
  
  if (!app) {
    app = getApps().length ? getApp() : initializeApp(firebaseConfig)
  }
  
  if (!authInstance && app) {
    authInstance = getAuth(app)
  }
  
  if (!dbInstance && app) {
    dbInstance = getFirestore(app)
  }
}

initializeFirebase()

export const auth = authInstance as unknown as ReturnType<typeof getAuth>
export const db = dbInstance as unknown as ReturnType<typeof getFirestore>
export { app, isFirebaseConfigured }
