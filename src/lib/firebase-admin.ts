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
    // Initialize with dummy values for build-time/mock environments
    admin.initializeApp({
      projectId: 'mock-project'
    });
  }
}

const db = admin.apps.length ? admin.firestore() : null as any;
const auth = admin.apps.length ? admin.auth() : null as any;

export const adminDb = db;
export const adminAuth = auth;
