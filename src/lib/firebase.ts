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

// Handle missing config for mock environments
const isMockAuth = process.env.NEXT_PUBLIC_MOCK_AUTH === 'true';
const finalConfig = (!firebaseConfig.apiKey && isMockAuth)
  ? { ...firebaseConfig, apiKey: "mock-api-key", projectId: "mock-project-id" }
  : firebaseConfig;

// Initialize Firebase
const app = getApps().length > 0 ? getApp() : initializeApp(finalConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export { app, auth, db };
