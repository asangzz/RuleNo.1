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

// Handle missing environment variables when mock auth is enabled
const finalConfig = process.env.NEXT_PUBLIC_MOCK_AUTH === 'true' && !firebaseConfig.apiKey
  ? {
      apiKey: "mock-api-key",
      authDomain: "mock-project-id.firebaseapp.com",
      projectId: "mock-project-id",
      storageBucket: "mock-project-id.appspot.com",
      messagingSenderId: "123456789",
      appId: "mock-app-id"
    }
  : firebaseConfig;

// Validate that we have at least an API key to avoid confusing "invalid API key" errors
if (!finalConfig.apiKey) {
  console.warn("Firebase API key is missing. Ensure NEXT_PUBLIC_FIREBASE_API_KEY is set in your environment.");
}

// Initialize Firebase
const app = getApps().length > 0 ? getApp() : initializeApp(finalConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export { app, auth, db };
