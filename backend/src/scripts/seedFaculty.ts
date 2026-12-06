/**
 * Real FSTSBZ faculty data — verified 2026-12-05.
 * Sources: official site fstsbz.rnu.tn, Wikipedia, official FB page,
 * and the official S1 2026-2027 timetables (SI1 + TIC1/TIC2).
 * Rooms: 26 confirmed from the timetables. Salle 5 is probable but
 * unconfirmed (noisy OCR) — NOT seeded. No capacities: unknown,
 * do not invent them; admin adds them later from the dashboard.
 * Only called from seedEmulator(), which already refuses to run
 * outside the Firebase emulators.
 */
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '../config/firebase.js';

export const FACULTY = {
  id: 'fstsbz',
  nameFr: 'Faculté des Sciences et Techniques de Sidi Bouzid',
  nameAr: 'كلية العلوم والتقنيات بسيدي بوزيد',
  shortName: 'FSTSBZ',
  universityFr: 'Université de Kairouan',
  addressFr: 'Campus Universitaire, Cité Agricole, Sidi Bouzid 9100, Tunisie',
  phone: '+216 76 636 260',
  fax: '+216 76 634 383',
  website: 'https://fstsbz.rnu.tn',
  email: 'fstsidibouzid@yahoo.fr',
  founded: '2012-09-04',
  deanFr: 'Krouma Abdelmajid',
  secretaryGeneralFr: 'Riadh Lifi',
};

export type RoomType = 'amphi' | 'salle' | 'labo' | 'info';

export interface FacultyRoom {
  id: string;
  code: string;
  nameFr: string;
  type: RoomType;
}

export const ROOMS: FacultyRoom[] = [
  { id: 'room-amphi', code: 'Amphi', nameFr: 'Amphithéâtre', type: 'amphi' },
  { id: 'room-salle-a', code: 'Salle A', nameFr: 'Salle A', type: 'salle' },
  { id: 'room-salle-e', code: 'Salle E', nameFr: 'Salle E', type: 'salle' },
  { id: 'room-salle-1', code: 'Salle 1', nameFr: 'Salle 1', type: 'salle' },
  { id: 'room-salle-2', code: 'Salle 2', nameFr: 'Salle 2', type: 'salle' },
  { id: 'room-salle-3', code: 'Salle 3', nameFr: 'Salle 3', type: 'salle' },
  { id: 'room-salle-4', code: 'Salle 4', nameFr: 'Salle 4', type: 'salle' },
  { id: 'room-salle-7', code: 'Salle 7', nameFr: 'Salle 7', type: 'salle' },
  { id: 'room-salle-8', code: 'Salle 8', nameFr: 'Salle 8', type: 'salle' },
  { id: 'room-salle-b', code: 'Salle B', nameFr: 'Salle B', type: 'salle' },
  { id: 'room-salle-c', code: 'Salle C', nameFr: 'Salle C', type: 'salle' },
  { id: 'room-salle-d', code: 'Salle D', nameFr: 'Salle D', type: 'salle' },
  { id: 'room-l1', code: 'L1', nameFr: 'Laboratoire L1', type: 'labo' },
  { id: 'room-l2', code: 'L2', nameFr: 'Laboratoire L2', type: 'labo' },
  { id: 'room-lp3', code: 'LP3', nameFr: 'Laboratoire LP3', type: 'labo' },
  { id: 'room-labo-telecom-2', code: 'Labo Telecom 2', nameFr: 'Laboratoire Télécom 2', type: 'labo' },
  { id: 'room-labo-electro', code: 'Labo Electro', nameFr: 'Laboratoire Electro', type: 'labo' },
  { id: 'room-labo-physique', code: 'Labo Physique', nameFr: 'Laboratoire de Physique', type: 'labo' },
  { id: 'room-labo-phys-2', code: 'Labo Phys 2', nameFr: 'Laboratoire de Physique 2', type: 'labo' },
  { id: 'room-labo-phys-1', code: 'Labo Physique 1', nameFr: 'Laboratoire de Physique 1', type: 'labo' },
  { id: 'room-info-1', code: 'Info 1', nameFr: 'Salle Info 1', type: 'info' },
  { id: 'room-info-2', code: 'Info 2', nameFr: 'Salle Info 2', type: 'info' },
  { id: 'room-info-3', code: 'Info 3', nameFr: 'Salle Info 3', type: 'info' },
  { id: 'room-info-4', code: 'Info 4', nameFr: 'Salle Info 4', type: 'info' },
  { id: 'room-info-5', code: 'Info 5', nameFr: 'Salle Info 5', type: 'info' },
  { id: 'room-info-6', code: 'Info 6', nameFr: 'Salle Info 6', type: 'info' },
];
// Salle 5: probable, NOT seeded. Confirm it on a real timetable first,
// then add: { id: 'room-salle-5', code: 'Salle 5', nameFr: 'Salle 5', type: 'salle' },

export interface FacultyDepartment {
  id: string;
  code: string;
  nameFr: string;
  nameAr: string;
  licences: { code: string; nameFr: string; nameAr: string }[];
}

export const DEPARTMENTS: FacultyDepartment[] = [
  {
    id: 'dept-math-info',
    code: 'MATH-INFO',
    nameFr: 'Mathématiques et Informatique',
    nameAr: 'الرياضيات والإعلامية',
    licences: [
      { code: 'L-INFO-GLSI', nameFr: "Licence en Sciences de l'Informatique — Génie Logiciel et Systèmes d'Information", nameAr: 'إجازة في علوم الإعلامية — هندسة البرمجيات وأنظمة المعلومات' },
      { code: 'L-TIC', nameFr: "Licence en Technologies de l'Information et de la Communication", nameAr: 'إجازة في تكنولوجيات المعلومات والاتصالات' },
    ],
  },
  {
    id: 'dept-phys-chim',
    code: 'PHYS-CHIM',
    nameFr: 'Physique et Chimie',
    nameAr: 'الفيزياء والكيمياء',
    licences: [
      { code: 'L-INSTR', nameFr: "Licence en Sciences de l'Instrumentation et de la Mesure", nameAr: 'إجازة في علوم القياس والأجهزة' },
      { code: 'L-MATER-ENR', nameFr: 'Licence en Sciences des Matériaux et Énergies Renouvelables', nameAr: 'إجازة في علوم المواد والطاقات المتجددة' },
    ],
  },
  {
    id: 'dept-biotech',
    code: 'BIOTECH',
    nameFr: 'Biotechnologie',
    nameAr: 'البيوتكنولوجيا',
    licences: [
      { code: 'L-BIO-ANAL', nameFr: 'Licence en Biologie Analytique et Expérimentale', nameAr: 'إجازة في البيولوجيا التحليلية والتجريبية' },
      { code: 'L-BIOTECH', nameFr: 'Licence en Biotechnologie et Valorisation des Bioressources', nameAr: 'إجازة في البيوتكنولوجيا وتثمين الموارد البيولوجية' },
      { code: 'L-AGROALIM', nameFr: 'Licence en Technologies Agroalimentaires', nameAr: 'إجازة في التكنولوجيات الغذائية' },
      { code: 'L-AGRO-IND', nameFr: "Licence en Ingénierie des Agro-industries", nameAr: 'إجازة في هندسة الصناعات الغذائية' },
    ],
  },
];

export interface FacultyGroup {
  id: string;
  departmentId: string;
  code: string;
  level: string;
  nameFr: string;
  nameAr: string;
}

export const GROUPS: FacultyGroup[] = [
  { id: 'grp-si1-g1', departmentId: 'dept-math-info', code: 'SI1-Gr1', level: 'SI1', nameFr: 'SI1 — Groupe 1 (TP1+TP2)', nameAr: 'سنة أولى إعلامية — الفوج 1' },
  { id: 'grp-si1-g2', departmentId: 'dept-math-info', code: 'SI1-Gr2', level: 'SI1', nameFr: 'SI1 — Groupe 2 (TP3+TP4)', nameAr: 'سنة أولى إعلامية — الفوج 2' },
  { id: 'grp-si1-g3', departmentId: 'dept-math-info', code: 'SI1-Gr3', level: 'SI1', nameFr: 'SI1 — Groupe 3 (TP5+TP6)', nameAr: 'سنة أولى إعلامية — الفوج 3' },
  { id: 'grp-si1-g4', departmentId: 'dept-math-info', code: 'SI1-Gr4', level: 'SI1', nameFr: 'SI1 — Groupe 4 (TP7+TP8)', nameAr: 'سنة أولى إعلامية — الفوج 4' },
  { id: 'grp-si1-g5', departmentId: 'dept-math-info', code: 'SI1-Gr5', level: 'SI1', nameFr: 'SI1 — Groupe 5 (TP9+TP10)', nameAr: 'سنة أولى إعلامية — الفوج 5' },
  { id: 'grp-tic1-g1', departmentId: 'dept-math-info', code: 'TIC1-Gr1', level: 'TIC1', nameFr: 'TIC1 — Groupe 1 (TP1+TP2)', nameAr: 'سنة أولى TIC — الفوج 1' },
  { id: 'grp-tic1-g2', departmentId: 'dept-math-info', code: 'TIC1-Gr2', level: 'TIC1', nameFr: 'TIC1 — Groupe 2 (TP3+TP4)', nameAr: 'سنة أولى TIC — الفوج 2' },
  { id: 'grp-tic1-g3', departmentId: 'dept-math-info', code: 'TIC1-Grp3', level: 'TIC1', nameFr: 'TIC1 — Groupe 3 (TP5+TP6)', nameAr: 'سنة أولى TIC — الفوج 3' },
  { id: 'grp-tic2-g1', departmentId: 'dept-math-info', code: 'TIC2-Gr1', level: 'TIC2', nameFr: 'TIC2 — Groupe 1 (TP1+TP2)', nameAr: 'سنة ثانية TIC — الفوج 1' },
];

export const TIME_SLOTS = [
  { index: 0, label: '08:30 - 10:00', startMin: 510, endMin: 600 },
  { index: 1, label: '10:10 - 11:40', startMin: 610, endMin: 700 },
  { index: 2, label: '11:50 - 13:20', startMin: 710, endMin: 800 },
  { index: 3, label: '13:30 - 15:00', startMin: 810, endMin: 900 },
  { index: 4, label: '15:10 - 16:40', startMin: 910, endMin: 1000 },
  { index: 5, label: '16:50 - 18:20', startMin: 1010, endMin: 1100 },
];

export async function seedFaculty() {
  console.log('Seeding real FSTSBZ faculty data (26 rooms, 3 departments, 9 groups)...');
  await adminDb.collection('faculty').doc(FACULTY.id).set({
    ...FACULTY,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  for (const dept of DEPARTMENTS) {
    await adminDb.collection('departments').doc(dept.id).set({
      code: dept.code,
      nameFr: dept.nameFr,
      nameAr: dept.nameAr,
      licences: dept.licences,
      isActive: true,
      createdAt: FieldValue.serverTimestamp(),
    });
  }
  for (const group of GROUPS) {
    await adminDb.collection('groups').doc(group.id).set({
      departmentId: group.departmentId,
      code: group.code,
      level: group.level,
      nameFr: group.nameFr,
      nameAr: group.nameAr,
      academicYear: '2026-2027',
      semester: 1,
      isActive: true,
      createdAt: FieldValue.serverTimestamp(),
    });
  }
  for (const room of ROOMS) {
    await adminDb.collection('rooms').doc(room.id).set({
      code: room.code,
      nameFr: room.nameFr,
      type: room.type,
      isActive: true,
      createdAt: FieldValue.serverTimestamp(),
    });
  }
  console.log(`Seeded faculty: 1 faculty, ${DEPARTMENTS.length} departments, ${GROUPS.length} groups, ${ROOMS.length} rooms.`);
}

