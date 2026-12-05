import 'dotenv/config';
import { z } from 'zod';

const EnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(4001),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  FIREBASE_PROJECT_ID: z.string().min(1).default('mon-compus'),
  FIREBASE_AUTH_EMULATOR_HOST: z.string().default('127.0.0.1:9099'),
  FIRESTORE_EMULATOR_HOST: z.string().default('127.0.0.1:8080'),
  USE_EMULATOR: z.string().default('true'),
  FIREBASE_SERVICE_ACCOUNT_JSON: z.string().optional(),
  // Master secret used to derive per-session QR keys. No default on purpose:
  // it must come from backend/.env (never from Git).
  QR_MASTER_SECRET_V1: z.string().min(32, 'QR_MASTER_SECRET_V1 must be at least 32 characters'),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-3.5-flash-lite'),
});

export const env = EnvSchema.parse(process.env);
export const CAMPUS_TIMEZONE = 'Africa/Tunis';
