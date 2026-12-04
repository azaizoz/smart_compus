import { initializeApp, getApps, App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { env } from './env.js';

// Ensure local hackathon runs against Firebase Emulator Suite by default
if (!process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  process.env.FIREBASE_AUTH_EMULATOR_HOST = env.FIREBASE_AUTH_EMULATOR_HOST;
}
if (!process.env.FIRESTORE_EMULATOR_HOST) {
  process.env.FIRESTORE_EMULATOR_HOST = env.FIRESTORE_EMULATOR_HOST;
}

const app: App =
  getApps().length > 0
    ? getApps()[0]
    : initializeApp({
        projectId: env.FIREBASE_PROJECT_ID,
      });

export const adminAuth = getAuth(app);
export const adminDb = getFirestore(app);
