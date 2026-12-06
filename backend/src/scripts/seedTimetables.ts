/**
 * Real SI1 timetables — transcribed 2026-12-05 from the official
 * S1 2026-2027 timetables (SI1-Gr1 + SI1-Gr2 images sent by the user).
 * 54 entries, 11 courses, 20 professors.
 * Notes:
 * - Session types: Cr -> 'CM' (same values as the demo data), TD, TP, CI.
 * - Split cells (two sessions in one slot, TP sub-groups) are kept as
 *   two entries with -a / -b ids; the app shows both in that slot.
 * - Real professors now HAVE demo user accounts: uid = the slug
 *   (e.g. prof-ahlem-khlifi), email <slug>@moncampus.local,
 *   password = demo password. The name is stored in the entry too.
 *   Demo professors (demo-prof-1/2) keep working with demo entries.
 * - Arabic course/professor names are transliterations.
 * - Remaining timetables (SI1-Gr3/Gr4/Gr5, TIC1, TIC2) are NOT here:
 *   add them in the same format once their images are available.
 * - Requires the real groups (grp-si1-g1/g2) from seedFaculty.ts.
 */
import { FieldValue } from 'firebase-admin/firestore';
import { adminAuth, adminDb } from '../config/firebase.js';

const DEMO_PASSWORD = 'DemoPassword2026!';

const COURSES: Record<string, { code: string; titleFr: string; titleAr: string; profId: string }> = {
  'crs-si1-atelier': { code: 'SI1-ATELIER', titleFr: 'Atelier de programmation 1', titleAr: 'ورشة البرمجة 1', profId: 'prof-ahlem-khlifi' },
  'crs-si1-log-form': { code: 'SI1-LOG-FORM', titleFr: 'Logique formelle', titleAr: 'المنطق الصوري', profId: 'prof-aymen-chaabouni' },
  'crs-si1-sys-log': { code: 'SI1-SYS-LOG', titleFr: 'Systèmes Logiques', titleAr: 'الأنظمة المنطقية', profId: 'prof-dhahri-salah' },
  'crs-si1-etud-univ': { code: 'SI1-ETUD-UNIV', titleFr: "Etudier à l'université", titleAr: 'الدراسة في الجامعة', profId: 'prof-slimani-melki' },
  'crs-si1-sys-exp': { code: 'SI1-SYS-EXP', titleFr: "Système d'exploitation", titleAr: 'نظام التشغيل', profId: 'prof-bassem-hadj-kacem' },
  'crs-si1-alg-1': { code: 'SI1-ALG-1', titleFr: 'Algèbre 1', titleAr: 'الجبر 1', profId: 'prof-ayada-jerbi' },
  'crs-si1-ana-1': { code: 'SI1-ANA-1', titleFr: 'Analyse 1', titleAr: 'التحليل 1', profId: 'prof-kadri-abdaoui' },
  'crs-si1-tech-mult': { code: 'SI1-TECH-MULT', titleFr: 'Technologies Multimédia', titleAr: 'التكنولوجيات المتعددة الوسائط', profId: 'prof-zakia-jellali' },
  'crs-si1-algo-sd': { code: 'SI1-ALGO-SD', titleFr: 'Algorithmique et structures de données', titleAr: 'الخوارزميات وهياكل البيانات', profId: 'prof-samar-bouazizi' },
  'crs-si1-fr-pro1': { code: 'SI1-FR-PRO1', titleFr: 'Français Professionnel 1', titleAr: 'الفرنسية المهنية 1', profId: 'prof-imen-nciri' },
  'crs-si1-dig-skills': { code: 'SI1-DIG-SKILLS', titleFr: 'Digital Skills', titleAr: 'المهارات الرقمية', profId: 'prof-amine-dali' },
};

const PROFS: Record<string, { nameFr: string; nameAr: string }> = {
  'prof-ahlem-khlifi': { nameFr: 'Ahlem Khlifi', nameAr: 'أحلام الخليفي' },
  'prof-aymen-chaabouni': { nameFr: 'Aymen Chaabouni', nameAr: 'أيمن الشعبوني' },
  'prof-dhahri-salah': { nameFr: 'Dhahri Salah', nameAr: 'الظاهري صالح' },
  'prof-slimani-melki': { nameFr: 'Slimani Melki', nameAr: 'سليماني الملكي' },
  'prof-bassem-hadj-kacem': { nameFr: 'Bassem Hadj Kacem', nameAr: 'باسم الحاج قاسم' },
  'prof-ayada-jerbi': { nameFr: 'Ayada Jerbi', nameAr: 'عيادة الجربي' },
  'prof-kadri-abdaoui': { nameFr: 'Kadri Abdaoui', nameAr: 'قادري العبداوي' },
  'prof-maha-hamdi': { nameFr: 'Maha Hamdi', nameAr: 'مها حمدي' },
  'prof-rania-chakroun': { nameFr: 'Rania Chakroun', nameAr: 'رانيا شقرون' },
  'prof-adel-amri': { nameFr: 'Adel Amri', nameAr: 'عادل العامري' },
  'prof-rihab-saidi': { nameFr: 'Rihab Saidi', nameAr: 'رحاب السعيدي' },
  'prof-samar-bouazizi': { nameFr: 'Samar Bouazizi', nameAr: 'سمر بوعزيزي' },
  'prof-nabila-daly': { nameFr: 'Nabila Daly', nameAr: 'نبيلة الدالي' },
  'prof-zakia-jellali': { nameFr: 'Zakia Jellali', nameAr: 'زكية الجلالي' },
  'prof-imen-nciri': { nameFr: 'Imen Nciri', nameAr: 'إيمان النصيري' },
  'prof-amine-dali': { nameFr: 'Amine DALI', nameAr: 'أمين الدالي' },
  'prof-fatma-elmnawer': { nameFr: 'Fatma Elmnawer', nameAr: 'فاطمة المنور' },
  'prof-samara-issaoui': { nameFr: 'Samara Issaoui', nameAr: 'سمراء العيساوي' },
  'prof-sayda-messaoudi': { nameFr: 'Sayda Messaoudi', nameAr: 'سيدة المسعودي' },
  'prof-adel-ben-ali': { nameFr: 'Adel Ben Ali', nameAr: 'عادل بن علي' },
};

// [id, courseId, profId, groupId, roomLabel, dayOfWeek (1=Lun..6=Sam), startMin, endMin, sessionType]
// Slots: 0=08:30-10:00, 1=10:10-11:40, 2=11:50-13:20, 3=13:30-15:00, 4=15:10-16:40, 5=16:50-18:20
const ENTRIES: [string, string, string, string, string, number, number, number, string][] = [
  // --- SI1-Gr1 (TP1+TP2) — Lun ---
  ['tt-si1-g1-1-0', 'crs-si1-atelier', 'prof-ahlem-khlifi', 'grp-si1-g1', 'Info 1', 1, 510, 600, 'TP'],
  ['tt-si1-g1-1-1', 'crs-si1-log-form', 'prof-aymen-chaabouni', 'grp-si1-g1', 'Amphi', 1, 610, 700, 'CM'],
  ['tt-si1-g1-1-3', 'crs-si1-sys-log', 'prof-dhahri-salah', 'grp-si1-g1', 'Salle E', 1, 810, 900, 'TD'],
  ['tt-si1-g1-1-4', 'crs-si1-etud-univ', 'prof-slimani-melki', 'grp-si1-g1', 'L1', 1, 910, 1000, 'CI'],
  // --- SI1-Gr1 — Mar ---
  ['tt-si1-g1-2-0', 'crs-si1-sys-exp', 'prof-bassem-hadj-kacem', 'grp-si1-g1', 'Amphi', 2, 510, 600, 'CM'],
  ['tt-si1-g1-2-1', 'crs-si1-alg-1', 'prof-ayada-jerbi', 'grp-si1-g1', 'Salle 2', 2, 610, 700, 'TD'],
  ['tt-si1-g1-2-3', 'crs-si1-ana-1', 'prof-kadri-abdaoui', 'grp-si1-g1', 'Amphi', 2, 810, 900, 'CM'],
  ['tt-si1-g1-2-4', 'crs-si1-sys-exp', 'prof-maha-hamdi', 'grp-si1-g1', 'Info 3', 2, 910, 1000, 'TP'],
  ['tt-si1-g1-2-5', 'crs-si1-sys-exp', 'prof-maha-hamdi', 'grp-si1-g1', 'Info 4', 2, 1010, 1100, 'TP'],
  // --- SI1-Gr1 — Mer ---
  ['tt-si1-g1-3-0', 'crs-si1-ana-1', 'prof-kadri-abdaoui', 'grp-si1-g1', 'Salle A', 3, 510, 600, 'TD'],
  ['tt-si1-g1-3-1', 'crs-si1-log-form', 'prof-aymen-chaabouni', 'grp-si1-g1', 'L1', 3, 610, 700, 'TD'],
  ['tt-si1-g1-3-2', 'crs-si1-sys-log', 'prof-dhahri-salah', 'grp-si1-g1', 'Amphi', 3, 710, 800, 'CM'],
  // --- SI1-Gr1 — Jeu ---
  ['tt-si1-g1-4-0-a', 'crs-si1-atelier', 'prof-rania-chakroun', 'grp-si1-g1', 'Amphi', 4, 510, 600, 'CM'],
  ['tt-si1-g1-4-0-b', 'crs-si1-atelier', 'prof-ahlem-khlifi', 'grp-si1-g1', 'Info 6', 4, 510, 600, 'TP'],
  ['tt-si1-g1-4-1-a', 'crs-si1-sys-log', 'prof-dhahri-salah', 'grp-si1-g1', 'Amphi', 4, 610, 700, 'CM'],
  ['tt-si1-g1-4-1-b', 'crs-si1-sys-log', 'prof-adel-amri', 'grp-si1-g1', 'LP3', 4, 610, 700, 'TP'],
  ['tt-si1-g1-4-3-a', 'crs-si1-sys-log', 'prof-adel-amri', 'grp-si1-g1', 'LP3', 4, 810, 900, 'TP'],
  ['tt-si1-g1-4-3-b', 'crs-si1-tech-mult', 'prof-rihab-saidi', 'grp-si1-g1', 'Info 4', 4, 810, 900, 'TP'],
  ['tt-si1-g1-4-4', 'crs-si1-alg-1', 'prof-ayada-jerbi', 'grp-si1-g1', 'Amphi', 4, 910, 1000, 'CM'],
  // --- SI1-Gr1 — Ven ---
  ['tt-si1-g1-5-1', 'crs-si1-algo-sd', 'prof-samar-bouazizi', 'grp-si1-g1', 'Amphi', 5, 610, 700, 'CM'],
  ['tt-si1-g1-5-3', 'crs-si1-algo-sd', 'prof-nabila-daly', 'grp-si1-g1', 'L2', 5, 810, 900, 'TD'],
  ['tt-si1-g1-5-4', 'crs-si1-tech-mult', 'prof-zakia-jellali', 'grp-si1-g1', 'Amphi', 5, 910, 1000, 'CM'],
  ['tt-si1-g1-5-5', 'crs-si1-fr-pro1', 'prof-imen-nciri', 'grp-si1-g1', 'Salle 1', 5, 1010, 1100, 'TD'],
  // --- SI1-Gr1 — Sam ---
  ['tt-si1-g1-6-0', 'crs-si1-dig-skills', 'prof-amine-dali', 'grp-si1-g1', 'Labo Telecom 2', 6, 510, 600, 'CI'],
  ['tt-si1-g1-6-1', 'crs-si1-atelier', 'prof-fatma-elmnawer', 'grp-si1-g1', 'Info 6', 6, 610, 700, 'TP'],
  ['tt-si1-g1-6-2-a', 'crs-si1-tech-mult', 'prof-rihab-saidi', 'grp-si1-g1', 'Info 4', 6, 710, 800, 'TP'],
  ['tt-si1-g1-6-2-b', 'crs-si1-atelier', 'prof-fatma-elmnawer', 'grp-si1-g1', 'Info 2', 6, 710, 800, 'TP'],
  // --- SI1-Gr2 (TP3+TP4) — Lun ---
  ['tt-si1-g2-1-1', 'crs-si1-log-form', 'prof-aymen-chaabouni', 'grp-si1-g2', 'Amphi', 1, 610, 700, 'CM'],
  ['tt-si1-g2-1-3', 'crs-si1-atelier', 'prof-ahlem-khlifi', 'grp-si1-g2', 'Info 1', 1, 810, 900, 'TP'],
  ['tt-si1-g2-1-4', 'crs-si1-atelier', 'prof-ahlem-khlifi', 'grp-si1-g2', 'Info 6', 1, 910, 1000, 'TP'],
  ['tt-si1-g2-1-5', 'crs-si1-etud-univ', 'prof-slimani-melki', 'grp-si1-g2', 'L2', 1, 1010, 1100, 'CI'],
  // --- SI1-Gr2 — Mar ---
  ['tt-si1-g2-2-0', 'crs-si1-sys-exp', 'prof-bassem-hadj-kacem', 'grp-si1-g2', 'Amphi', 2, 510, 600, 'CM'],
  ['tt-si1-g2-2-1-a', 'crs-si1-log-form', 'prof-aymen-chaabouni', 'grp-si1-g2', 'Salle 3', 2, 610, 700, 'TD'],
  ['tt-si1-g2-2-1-b', 'crs-si1-sys-log', 'prof-sayda-messaoudi', 'grp-si1-g2', 'LP3', 2, 610, 700, 'TP'],
  ['tt-si1-g2-2-3', 'crs-si1-ana-1', 'prof-kadri-abdaoui', 'grp-si1-g2', 'Amphi', 2, 810, 900, 'CM'],
  ['tt-si1-g2-2-4-a', 'crs-si1-sys-log', 'prof-dhahri-salah', 'grp-si1-g2', 'L2', 2, 910, 1000, 'TD'],
  ['tt-si1-g2-2-4-b', 'crs-si1-sys-log', 'prof-sayda-messaoudi', 'grp-si1-g2', 'LP3', 2, 910, 1000, 'TP'],
  ['tt-si1-g2-2-5', 'crs-si1-alg-1', 'prof-ayada-jerbi', 'grp-si1-g2', 'L1', 2, 1010, 1100, 'TD'],
  // --- SI1-Gr2 — Mer ---
  ['tt-si1-g2-3-0', 'crs-si1-fr-pro1', 'prof-samara-issaoui', 'grp-si1-g2', 'Salle 2', 3, 510, 600, 'TD'],
  ['tt-si1-g2-3-1', 'crs-si1-ana-1', 'prof-kadri-abdaoui', 'grp-si1-g2', 'L2', 3, 610, 700, 'TD'],
  ['tt-si1-g2-3-2', 'crs-si1-sys-log', 'prof-dhahri-salah', 'grp-si1-g2', 'Amphi', 3, 710, 800, 'CM'],
  // --- SI1-Gr2 — Jeu ---
  ['tt-si1-g2-4-0', 'crs-si1-atelier', 'prof-rania-chakroun', 'grp-si1-g2', 'Amphi', 4, 510, 600, 'CM'],
  ['tt-si1-g2-4-1-a', 'crs-si1-sys-log', 'prof-dhahri-salah', 'grp-si1-g2', 'Amphi', 4, 610, 700, 'CM'],
  ['tt-si1-g2-4-1-b', 'crs-si1-atelier', 'prof-ahlem-khlifi', 'grp-si1-g2', 'Info 6', 4, 610, 700, 'TP'],
  ['tt-si1-g2-4-3-a', 'crs-si1-atelier', 'prof-ahlem-khlifi', 'grp-si1-g2', 'Info 2', 4, 810, 900, 'TP'],
  ['tt-si1-g2-4-3-b', 'crs-si1-sys-exp', 'prof-adel-ben-ali', 'grp-si1-g2', 'Info 6', 4, 810, 900, 'TP'],
  ['tt-si1-g2-4-4', 'crs-si1-alg-1', 'prof-ayada-jerbi', 'grp-si1-g2', 'Amphi', 4, 910, 1000, 'CM'],
  // --- SI1-Gr2 — Ven ---
  ['tt-si1-g2-5-0', 'crs-si1-algo-sd', 'prof-nabila-daly', 'grp-si1-g2', 'Salle 2', 5, 510, 600, 'TD'],
  ['tt-si1-g2-5-1', 'crs-si1-algo-sd', 'prof-samar-bouazizi', 'grp-si1-g2', 'Amphi', 5, 610, 700, 'CM'],
  ['tt-si1-g2-5-3', 'crs-si1-sys-exp', 'prof-adel-ben-ali', 'grp-si1-g2', 'Info 6', 5, 810, 900, 'TP'],
  ['tt-si1-g2-5-4', 'crs-si1-tech-mult', 'prof-zakia-jellali', 'grp-si1-g2', 'Amphi', 5, 910, 1000, 'CM'],
  // --- SI1-Gr2 — Sam ---
  ['tt-si1-g2-6-0', 'crs-si1-tech-mult', 'prof-rihab-saidi', 'grp-si1-g2', 'Info 4', 6, 510, 600, 'TP'],
  ['tt-si1-g2-6-1', 'crs-si1-tech-mult', 'prof-rihab-saidi', 'grp-si1-g2', 'Info 3', 6, 610, 700, 'TP'],
  ['tt-si1-g2-6-2', 'crs-si1-dig-skills', 'prof-amine-dali', 'grp-si1-g2', 'Labo Telecom 2', 6, 710, 800, 'CI'],
];

const NEW_STUDENTS = [
  { uid: 'demo-student-si1-g1', email: 'student.si1g1@moncampus.local', fullNameFr: 'Étudiant Démo SI1-Gr1', fullNameAr: 'طالب تجريبي SI1-Gr1', groupId: 'grp-si1-g1', studentCode: 'SI1-2026-001', preferredLocale: 'fr' as const },
  { uid: 'demo-student-si1-g2', email: 'student.si1g2@moncampus.local', fullNameFr: 'Étudiant Démo SI1-Gr2', fullNameAr: 'طالب تجريبي SI1-Gr2', groupId: 'grp-si1-g2', studentCode: 'SI1-2026-002', preferredLocale: 'ar' as const },
];

async function upsertDemoStudent(acc: (typeof NEW_STUDENTS)[number]) {
  try {
    await adminAuth.getUser(acc.uid);
    await adminAuth.updateUser(acc.uid, { email: acc.email, password: DEMO_PASSWORD, displayName: acc.fullNameFr, disabled: false });
  } catch {
    await adminAuth.createUser({ uid: acc.uid, email: acc.email, password: DEMO_PASSWORD, displayName: acc.fullNameFr, disabled: false });
  }
  await adminAuth.setCustomUserClaims(acc.uid, { role: 'student', isActive: true });
  await adminDb.collection('users').doc(acc.uid).set({
    uid: acc.uid,
    email: acc.email,
    fullNameFr: acc.fullNameFr,
    fullNameAr: acc.fullNameAr,
    role: 'student',
    isActive: true,
    departmentId: 'dept-math-info',
    groupId: acc.groupId,
    studentCode: acc.studentCode,
    preferredLocale: acc.preferredLocale,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
}

async function upsertDemoProfessor(slug: string, prof: { nameFr: string; nameAr: string }) {
  const email = `${slug}@moncampus.local`;
  try {
    await adminAuth.getUser(slug);
    await adminAuth.updateUser(slug, { email, password: DEMO_PASSWORD, displayName: prof.nameFr, disabled: false });
  } catch {
    await adminAuth.createUser({ uid: slug, email, password: DEMO_PASSWORD, displayName: prof.nameFr, disabled: false });
  }
  await adminAuth.setCustomUserClaims(slug, { role: 'professor', isActive: true });
  await adminDb.collection('users').doc(slug).set({
    uid: slug,
    email,
    fullNameFr: prof.nameFr,
    fullNameAr: prof.nameAr,
    role: 'professor',
    isActive: true,
    departmentId: 'dept-math-info',
    groupId: null,
    studentCode: null,
    preferredLocale: 'fr',
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
}

export async function seedTimetables() {
  console.log('Seeding real SI1 timetables (Gr1 + Gr2, 54 entries, 11 courses)...');
  for (const [id, course] of Object.entries(COURSES)) {
    await adminDb.collection('courses').doc(id).set({
      code: course.code,
      titleFr: course.titleFr,
      titleAr: course.titleAr,
      departmentId: 'dept-math-info',
      professorId: course.profId,
      groupIds: ['grp-si1-g1', 'grp-si1-g2'],
      semester: 'S1-2026',
      isActive: true,
      createdAt: FieldValue.serverTimestamp(),
    });
  }
  for (const [id, courseId, profId, groupId, room, day, start, end, type] of ENTRIES) {
    const course = COURSES[courseId];
    const prof = PROFS[profId];
    await adminDb.collection('timetable_entries').doc(id).set({
      courseId,
      courseCode: course.code,
      courseTitleFr: course.titleFr,
      courseTitleAr: course.titleAr,
      professorId: profId,
      professorNameFr: prof.nameFr,
      professorNameAr: prof.nameAr,
      groupId,
      roomLabel: room,
      dayOfWeek: day,
      startMinute: start,
      endMinute: end,
      sessionType: type,
      semester: 'S1-2026',
      isActive: true,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }
  for (const acc of NEW_STUDENTS) {
    await upsertDemoStudent(acc);
  }
  for (const [slug, prof] of Object.entries(PROFS)) {
    await upsertDemoProfessor(slug, prof);
  }
  console.log(`Seeded timetables: ${Object.keys(COURSES).length} courses, ${ENTRIES.length} entries, ${NEW_STUDENTS.length} students, ${Object.keys(PROFS).length} professors.`);
}
