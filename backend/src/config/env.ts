import 'dotenv/config';
import { z } from 'zod';

const EnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(4001),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  FIREBASE_PROJECT_ID: z.string().min(1).default('mon-compus'),
  FIREBASE_AUTH_EMULATOR_HOST: z.string().default('127.0.0.1:9099'),
  FIRESTORE_EMULATOR_HOST: z.string().default('127.0.0.1:8080'),
});

export const env = EnvSchema.parse(process.env);
export const CAMPUS_TIMEZONE = 'Africa/Tunis';
