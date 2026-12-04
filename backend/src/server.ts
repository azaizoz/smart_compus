import { createApp } from './app.js';
import { env } from './config/env.js';

const app = createApp();

app.listen(env.PORT, () => {
  console.log(`[mon-campus-backend] listening on http://localhost:${env.PORT}`);
  console.log(`[mon-campus-backend] auth emulator: ${env.FIREBASE_AUTH_EMULATOR_HOST}`);
  console.log(`[mon-campus-backend] firestore emulator: ${env.FIRESTORE_EMULATOR_HOST}`);
});
