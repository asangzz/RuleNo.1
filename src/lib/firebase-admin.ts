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
    // Initialize with mock values for UI development if no keys are present
    admin.initializeApp({
      projectId: 'mock-project-id',
    });
  }
}

// Export as nullable to allow components to handle missing initialization gracefully
export const adminDb = admin.apps.length > 0 ? admin.firestore() : null;
export const adminAuth = admin.apps.length > 0 ? admin.auth() : null;
