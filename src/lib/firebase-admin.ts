import * as admin from 'firebase-admin';

if (!admin.apps.length) {
  // Use a safer initialization for environments where keys might be missing
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (projectId && clientEmail && privateKey) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId,
        clientEmail,
        privateKey,
      }),
      databaseURL: `https://${projectId}.firebaseio.com`,
    });
  } else if (process.env.NEXT_PUBLIC_MOCK_AUTH === 'true') {
    // Initialize with dummy data for mock mode during build/dev
    admin.initializeApp({
      projectId: 'mock-project-id',
    });
  }
}

// Export null-casted objects if not initialized to prevent crashes during module evaluation
export const adminDb = admin.apps.length ? admin.firestore() : null as unknown as admin.firestore.Firestore;
export const adminAuth = admin.apps.length ? admin.auth() : null as unknown as admin.auth.Auth;
