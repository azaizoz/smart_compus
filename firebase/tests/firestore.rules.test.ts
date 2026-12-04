import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'mon-compus',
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
      uid: 'student-g1',
      email: 'student1@moncampus.local',
      role: 'student',
      isActive: true,
      departmentId: 'dept-info',
      groupId: 'grp-l2-g1',
      preferredLocale: 'fr',
    });
    await setDoc(doc(db, 'users', 'student-g2'), {
      uid: 'student-g2',
      email: 'student2@moncampus.local',
      role: 'student',
      isActive: true,
      departmentId: 'dept-info',
      groupId: 'grp-l2-g2',
      preferredLocale: 'ar',
    });
    await setDoc(doc(db, 'users', 'prof-1'), {
      uid: 'prof-1',
      email: 'prof1@moncampus.local',
      role: 'professor',
      isActive: true,
      departmentId: 'dept-info',
      groupId: null,
      preferredLocale: 'fr',
    });
    await setDoc(doc(db, 'timetable_entries', 'tt-g1'), {
      courseId: 'crs-algo',
      professorId: 'prof-1',
      groupId: 'grp-l2-g1',
      dayOfWeek: 1,
      startMinute: 510,
      endMinute: 600,
      isActive: true,
    });
    await setDoc(doc(db, 'timetable_entries', 'tt-g2'), {
      courseId: 'crs-db',
      professorId: 'prof-2',
      groupId: 'grp-l2-g2',
      dayOfWeek: 2,
      startMinute: 510,
      endMinute: 600,
      isActive: true,
    });
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe('Mon Campus Firestore Security Rules', () => {
  it('denies unauthenticated access globally', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anonDb, 'users', 'student-g1')));
    await assertFails(getDoc(doc(anonDb, 'timetable_entries', 'tt-g1')));
  });

  it('prevents students from reading other users or escalating roles', async () => {
    const studentDb = testEnv
      .authenticatedContext('student-g1', { role: 'student', isActive: true })
      .firestore();

    await assertSucceeds(getDoc(doc(studentDb, 'users', 'student-g1')));
    await assertFails(getDoc(doc(studentDb, 'users', 'student-g2')));

    // Role & groupId escalation blocked
    await assertFails(updateDoc(doc(studentDb, 'users', 'student-g1'), { role: 'admin' }));
    await assertFails(updateDoc(doc(studentDb, 'users', 'student-g1'), { groupId: 'grp-l2-g2' }));

    // Preferred locale update allowed
    await assertSucceeds(
      updateDoc(doc(studentDb, 'users', 'student-g1'), { preferredLocale: 'ar' }),
    );
  });

  it('blocks direct client access to FCM token subcollections', async () => {
    const studentDb = testEnv
      .authenticatedContext('student-g1', { role: 'student', isActive: true })
      .firestore();

    await assertFails(
      setDoc(doc(studentDb, 'users', 'student-g1', 'fcm_tokens', 'hash1'), {
        token: 'fake-token',
      }),
    );
    await assertFails(getDoc(doc(studentDb, 'users', 'student-g1', 'fcm_tokens', 'hash1')));
  });

  it('enforces group-scoped timetable reads for students and course-scoped reads for professors', async () => {
    const studentDb = testEnv
      .authenticatedContext('student-g1', { role: 'student', isActive: true })
      .firestore();
    await assertSucceeds(getDoc(doc(studentDb, 'timetable_entries', 'tt-g1')));
    await assertFails(getDoc(doc(studentDb, 'timetable_entries', 'tt-g2')));
    await assertFails(setDoc(doc(studentDb, 'timetable_entries', 'tt-hack'), { groupId: 'grp-l2-g1' }));

    const profDb = testEnv
      .authenticatedContext('prof-1', { role: 'professor', isActive: true })
      .firestore();
    await assertSucceeds(getDoc(doc(profDb, 'timetable_entries', 'tt-g1')));
    await assertFails(getDoc(doc(profDb, 'timetable_entries', 'tt-g2')));
  });

  it('blocks direct client writes to attendance_records and attendance_session_secrets', async () => {
    const studentDb = testEnv
      .authenticatedContext('student-g1', { role: 'student', isActive: true })
      .firestore();
    await assertFails(
      setDoc(doc(studentDb, 'attendance_records', 'sess1_student-g1'), {
        studentId: 'student-g1',
        status: 'present',
      }),
    );
    await assertFails(getDoc(doc(studentDb, 'attendance_session_secrets', 'sess1')));
  });
});
