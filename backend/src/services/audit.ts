import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '../config/firebase.js';
import { UserRole } from '../middleware/auth.js';

export interface AuditInput {
  action: string;
  actorId: string;
  actorRole: UserRole | 'system';
  targetCollection: string;
  targetId: string;
  summary: string;
  metadata?: Record<string, unknown>;
}

export async function writeAuditLog(input: AuditInput): Promise<void> {
  await adminDb.collection('audit_logs').add({
    action: input.action,
    actorId: input.actorId,
    actorRole: input.actorRole,
    targetCollection: input.targetCollection,
    targetId: input.targetId,
    summary: input.summary,
    metadata: input.metadata ?? {},
    createdAt: FieldValue.serverTimestamp(),
  });
}
