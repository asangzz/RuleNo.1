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

// Initialize Firebase
const isMock = process.env.NEXT_PUBLIC_MOCK_AUTH === 'true';

const app = (getApps().length > 0)
  ? getApp()
  : initializeApp(isMock ? { ...firebaseConfig, apiKey: 'mock-api-key' } : firebaseConfig);

const auth = getAuth(app);

// Mock Firestore for development/testing if enabled
let db: any;
if (isMock) {
  const mockDbHandler = {
    get: (target: any, prop: string) => {
      if (typeof target[prop] === 'function') {
        return (...args: any[]) => new Proxy(target[prop](...args), mockDbHandler);
      }
      if (prop === 'then') {
        return (resolve: any) => resolve({
          exists: () => false,
          data: () => ({}),
          docs: []
        });
      }
      return new Proxy(() => {}, mockDbHandler);
    }
  };
  db = new Proxy({}, mockDbHandler);
} else {
  db = getFirestore(app);
}

export { app, auth, db };
