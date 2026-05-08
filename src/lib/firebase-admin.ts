import * as admin from 'firebase-admin';

if (!admin.apps.length) {
  // Use a safer initialization for environments where keys might be missing
  const projectId = process.env.FIREBASE_PROJECT_ID || (process.env.NEXT_PUBLIC_MOCK_AUTH === 'true' ? 'mock-project-id' : undefined);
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
  } else if (process.env.NEXT_PUBLIC_MOCK_AUTH === 'true' && projectId) {
    // Basic init for mock mode to prevent some errors, though firestore() might still fail if not fully initialized
    admin.initializeApp({
      projectId: projectId,
    });
  }
}

export const adminDb = admin.apps.length ? admin.firestore() : null;
export const adminAuth = admin.apps.length ? admin.auth() : null;
