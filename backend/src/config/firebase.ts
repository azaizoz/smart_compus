import { initializeApp, getApps, App, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { env } from './env.js';

// Local (run_demo.sh): USE_EMULATOR=true (default) -> Firebase Emulator Suite.
// Production (Render): USE_EMULATOR=false + FIREBASE_SERVICE_ACCOUNT_JSON.
const useEmulator = env.USE_EMULATOR !== 'false';

if (useEmulator) {
  if (!process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    process.env.FIREBASE_AUTH_EMULATOR_HOST = env.FIREBASE_AUTH_EMULATOR_HOST;
  }
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    process.env.FIRESTORE_EMULATOR_HOST = env.FIRESTORE_EMULATOR_HOST;
  }
}

const app: App =
  getApps().length > 0
    ? getApps()[0]
    : initializeApp(
        env.FIREBASE_SERVICE_ACCOUNT_JSON && !useEmulator
          ? {
              projectId: env.FIREBASE_PROJECT_ID,
              credential: cert(JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON)),
            }
          : { projectId: env.FIREBASE_PROJECT_ID },
      );

export const adminAuth = getAuth(app);
export const adminDb = getFirestore(app);
