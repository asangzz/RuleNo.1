import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Validate that we have at least an API key to avoid confusing "invalid API key" errors
if (!firebaseConfig.apiKey) {
  console.warn("Firebase API key is missing. Ensure NEXT_PUBLIC_FIREBASE_API_KEY is set in your environment.");
}

// In mock auth mode, we provide a dummy config to prevent initialization errors
const finalConfig = process.env.NEXT_PUBLIC_MOCK_AUTH === 'true' && !firebaseConfig.apiKey
  ? { ...firebaseConfig, apiKey: 'mock-api-key' }
  : firebaseConfig;

// Initialize Firebase
const app = getApps().length > 0 ? getApp() : initializeApp(finalConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export { app, auth, db };
