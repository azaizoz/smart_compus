import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'mon-compus-extra',
    firestore: {
      host: '127.0.0.1',
      port: 8080,
      rules: readFileSync(resolve(__dirname, '../firestore.rules'), 'utf8'),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users', 'student-g1'), {
      uid: 'student-g1', email: 'student1@moncampus.local', role: 'student',
      isActive: true, departmentId: 'dept-info', groupId: 'grp-l2-g1', preferredLocale: 'fr',
    });
    await setDoc(doc(db, 'users', 'student-g2'), {
      uid: 'student-g2', email: 'student2@moncampus.local', role: 'student',
      isActive: true, departmentId: 'dept-info', groupId: 'grp-l2-g2', preferredLocale: 'ar',
    });
    await setDoc(doc(db, 'users', 'prof-1'), {
      uid: 'prof-1', email: 'prof1@moncampus.local', role: 'professor',
      isActive: true, departmentId: 'dept-info', groupId: null, preferredLocale: 'fr',
    });
    await setDoc(doc(db, 'users', 'admin-1'), {
      uid: 'admin-1', email: 'admin@moncampus.local', role: 'admin',
      isActive: true, departmentId: 'dept-info', groupId: null, preferredLocale: 'fr',
    });
    await setDoc(doc(db, 'class_cancellations', 'cancel-g1'), {
      groupId: 'grp-l2-g1', professorId: 'prof-1', occurrenceDate: '2026-12-07',
    });
    await setDoc(doc(db, 'class_cancellations', 'cancel-g2'), {
      groupId: 'grp-l2-g2', professorId: 'prof-2', occurrenceDate: '2026-12-07',
    });
    await setDoc(doc(db, 'announcements', 'ann-all'), {
      published: true, targetScope: 'all', targetIds: [],
    });
    await setDoc(doc(db, 'announcements', 'ann-unpub'), {
      published: false, targetScope: 'all', targetIds: [],
    });
    await setDoc(doc(db, 'announcements', 'ann-group'), {
      published: true, targetScope: 'group', targetIds: ['grp-l2-g1'],
    });
    await setDoc(doc(db, 'support_tickets', 'ticket-1'), {
      studentId: 'student-g1', title: 'probleme',
    });
    await setDoc(doc(db, 'support_tickets', 'ticket-2'), {
      studentId: 'student-g2', title: 'probleme',
    });
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe('Firestore rules - extra collections', () => {
  it('class_cancellations are group-scoped and read-only for clients', async () => {
    const studentDb = testEnv
      .authenticatedContext('student-g1', { role: 'student', isActive: true })
      .firestore();
    await assertSucceeds(getDoc(doc(studentDb, 'class_cancellations', 'cancel-g1')));
    await assertFails(getDoc(doc(studentDb, 'class_cancellations', 'cancel-g2')));
    await assertFails(setDoc(doc(studentDb, 'class_cancellations', 'cancel-hack'), { groupId: 'grp-l2-g1' }));
  });

  it('announcements are only readable when published and targeted', async () => {
    const studentDb = testEnv
      .authenticatedContext('student-g1', { role: 'student', isActive: true })
      .firestore();
    await assertSucceeds(getDoc(doc(studentDb, 'announcements', 'ann-all')));
    await assertFails(getDoc(doc(studentDb, 'announcements', 'ann-unpub')));
    await assertSucceeds(getDoc(doc(studentDb, 'announcements', 'ann-group')));
    const student2Db = testEnv
      .authenticatedContext('student-g2', { role: 'student', isActive: true })
      .firestore();
    await assertFails(getDoc(doc(student2Db, 'announcements', 'ann-group')));
  });

  it('student_reminders can only be created by their owner with a title', async () => {
    const studentDb = testEnv
      .authenticatedContext('student-g1', { role: 'student', isActive: true })
      .firestore();
    await assertSucceeds(setDoc(doc(studentDb, 'student_reminders', 'rem-1'), { userId: 'student-g1', title: 'reviser algo' }));
    await assertFails(setDoc(doc(studentDb, 'student_reminders', 'rem-2'), { userId: 'student-g2', title: 'hack' }));
    await assertFails(setDoc(doc(studentDb, 'student_reminders', 'rem-3'), { userId: 'student-g1', title: '' }));
  });

  it('support_tickets are readable by their owner and by admin only', async () => {
    const studentDb = testEnv
      .authenticatedContext('student-g1', { role: 'student', isActive: true })
      .firestore();
    await assertSucceeds(getDoc(doc(studentDb, 'support_tickets', 'ticket-1')));
    await assertFails(getDoc(doc(studentDb, 'support_tickets', 'ticket-2')));
    const adminDb = testEnv
      .authenticatedContext('admin-1', { role: 'admin', isActive: true })
      .firestore();
    await assertSucceeds(getDoc(doc(adminDb, 'support_tickets', 'ticket-2')));
  });
});
