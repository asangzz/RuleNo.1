import { initializeApp, getApps, getApp, FirebaseApp } from "firebase/app";
import { getAuth, Auth } from "firebase/auth";
import { getFirestore, Firestore } from "firebase/firestore";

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

let app: FirebaseApp, auth: Auth, db: Firestore;

if (process.env.NEXT_PUBLIC_MOCK_AUTH === 'true' && !firebaseConfig.apiKey) {
  // Mock Firebase initialization for development/testing without real keys
  app = { name: '[DEFAULT]', options: {}, automaticDataCollectionEnabled: false };
  auth = {
    onAuthStateChanged: (cb: (user: { uid: string; email: string } | null) => void) => {
      // Return a mock user if needed, or null
      setTimeout(() => cb({ uid: 'mock-user-123', email: 'jules@example.com' }), 0);
      return () => {};
    },
    signOut: async () => {},
  } as unknown as ReturnType<typeof getAuth>;
  db = new Proxy({}, {
    get: () => {
      // Return a function that returns a proxy to catch all chain calls
      return () => new Proxy({}, {
        get: (_t, p) => {
          if (p === 'withConverter') return () => ({
            where: () => ({ get: async () => ({ docs: [] }) }),
            get: async () => ({
              exists: () => true,
              data: () => ({ targetMOS: 50 }),
              docs: [
                { id: '1', data: () => ({ ticker: 'AAPL', currentPrice: 150, eps: 6, growthRate: 0.15, historicalHighPE: 30, createdAt: new Date().toISOString() }) },
                { id: '2', data: () => ({ ticker: 'MSFT', currentPrice: 300, eps: 10, growthRate: 0.20, historicalHighPE: 35, createdAt: new Date().toISOString() }) }
              ]
            }),
          });
          // Catch any other chain methods like where, orderBy, limit, etc.
          return () => ({});
        }
      });
    }
  }) as unknown as ReturnType<typeof getFirestore>;
} else {
  // Initialize Firebase normally
  app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
}

export { app, auth, db };
