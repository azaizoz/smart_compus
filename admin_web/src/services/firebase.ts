import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'demo-api-key-local-emulator',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'mon-compus.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'mon-compus',
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

if (import.meta.env.VITE_USE_EMULATOR !== 'false') {
  const emulatorUrl = import.meta.env.VITE_AUTH_EMULATOR_URL || 'http://127.0.0.1:9099';
  connectAuthEmulator(auth, emulatorUrl, { disableWarnings: true });
}
