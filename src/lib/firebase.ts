import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || (process.env.NEXT_PUBLIC_MOCK_AUTH === 'true' ? 'mock-api-key' : undefined),
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || (process.env.NEXT_PUBLIC_MOCK_AUTH === 'true' ? 'mock-project.firebaseapp.com' : undefined),
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || (process.env.NEXT_PUBLIC_MOCK_AUTH === 'true' ? 'mock-project' : undefined),
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Filter out undefined values to satisfy Firebase initialization
const filteredConfig = Object.fromEntries(
  Object.entries(firebaseConfig).filter(([_, v]) => v !== undefined)
);

// Validate that we have at least an API key to avoid confusing "invalid API key" errors
if (!firebaseConfig.apiKey && process.env.NEXT_PUBLIC_MOCK_AUTH !== 'true') {
  console.warn("Firebase API key is missing. Ensure NEXT_PUBLIC_FIREBASE_API_KEY is set in your environment.");
}

// Initialize Firebase
const app = getApps().length > 0 ? getApp() : initializeApp(filteredConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export { app, auth, db };
