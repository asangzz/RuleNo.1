import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const isMockAuth = process.env.NEXT_PUBLIC_MOCK_AUTH === 'true';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || (isMockAuth ? 'mock-api-key' : undefined),
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || (isMockAuth ? 'mock-project.firebaseapp.com' : undefined),
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || (isMockAuth ? 'mock-project' : undefined),
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || (isMockAuth ? 'mock-project.appspot.com' : undefined),
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || (isMockAuth ? '123456789' : undefined),
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || (isMockAuth ? '1:123456789:web:abcdef' : undefined),
};

const finalConfig = Object.fromEntries(
  Object.entries(firebaseConfig).filter(([, v]) => v !== undefined)
) as Record<string, string>;

// Validate that we have at least an API key to avoid confusing "invalid API key" errors
if (!finalConfig.apiKey && !isMockAuth) {
  console.warn("Firebase API key is missing. Ensure NEXT_PUBLIC_FIREBASE_API_KEY is set in your environment.");
}

// Initialize Firebase
const app = getApps().length > 0 ? getApp() : initializeApp(finalConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export { app, auth, db };
