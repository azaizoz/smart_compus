/**
 * Real SI1 + TIC timetables — transcribed 2026-12-05/06 from the official
 * S1 2026-2027 timetables (all 9 groups, from the planning document).
 * 246 entries, 27 courses, 45 professors.
 * Notes:
 * - Session types: Cr -> 'CM' (same values as the demo data), TD, TP, CI.
 * - Split cells (two sessions in one slot, TP sub-groups) are kept as
 *   two entries with -a / -b ids; the app shows both in that slot.
 * - Real professors now HAVE demo user accounts: uid = the slug
 *   (e.g. prof-ahlem-khlifi), email <slug>@moncampus.local,
 *   password = demo password. The name is stored in the entry too.
 *   Demo professors (demo-prof-1/2) keep working with demo entries.
 * - Arabic course/professor names are transliterations.
 * - All 9 groups are transcribed here (SI1-Gr1..Gr5, TIC1-Gr1/Gr2/Grp3, TIC2-Gr1).
 * - Requires the real groups (9 groups) from seedFaculty.ts.
 */
import { FieldValue } from 'firebase-admin/firestore';
import { adminAuth, adminDb } from '../config/firebase.js';

const DEMO_PASSWORD = 'DemoPassword2026!';

const SI1_GROUPS = ['grp-si1-g1', 'grp-si1-g2', 'grp-si1-g3', 'grp-si1-g4', 'grp-si1-g5'];
const TIC1_GROUPS = ['grp-tic1-g1', 'grp-tic1-g2', 'grp-tic1-g3'];
const TIC2_GROUPS = ['grp-tic2-g1'];

const COURSES: Record<string, { code: string; titleFr: string; titleAr: string; profId: string; groups: string[] }> = {
  'crs-si1-atelier': { code: 'SI1-ATELIER', titleFr: 'Atelier de programmation 1', titleAr: 'ورشة البرمجة 1', profId: 'prof-ahlem-khlifi', groups: SI1_GROUPS },
  'crs-si1-log-form': { code: 'SI1-LOG-FORM', titleFr: 'Logique formelle', titleAr: 'المنطق الصوري', profId: 'prof-aymen-chaabouni', groups: SI1_GROUPS },
  'crs-si1-sys-log': { code: 'SI1-SYS-LOG', titleFr: 'Systèmes Logiques', titleAr: 'الأنظمة المنطقية', profId: 'prof-dhahri-salah', groups: SI1_GROUPS },
  'crs-si1-etud-univ': { code: 'SI1-ETUD-UNIV', titleFr: "Etudier à l'université", titleAr: 'الدراسة في الجامعة', profId: 'prof-slimani-melki', groups: [...SI1_GROUPS, ...TIC1_GROUPS] },
  'crs-si1-sys-exp': { code: 'SI1-SYS-EXP', titleFr: "Système d'exploitation", titleAr: 'نظام التشغيل', profId: 'prof-bassem-hadj-kacem', groups: SI1_GROUPS },
  'crs-si1-alg-1': { code: 'SI1-ALG-1', titleFr: 'Algèbre 1', titleAr: 'الجبر 1', profId: 'prof-ayada-jerbi', groups: [...SI1_GROUPS, ...TIC1_GROUPS] },
  'crs-si1-ana-1': { code: 'SI1-ANA-1', titleFr: 'Analyse 1', titleAr: 'التحليل 1', profId: 'prof-kadri-abdaoui', groups: [...SI1_GROUPS, ...TIC1_GROUPS] },
  'crs-si1-tech-mult': { code: 'SI1-TECH-MULT', titleFr: 'Technologies Multimédia', titleAr: 'التكنولوجيات المتعددة الوسائط', profId: 'prof-zakia-jellali', groups: SI1_GROUPS },
  'crs-si1-algo-sd': { code: 'SI1-ALGO-SD', titleFr: 'Algorithmique et structures de données', titleAr: 'الخوارزميات وهياكل البيانات', profId: 'prof-samar-bouazizi', groups: SI1_GROUPS },
  'crs-si1-fr-pro1': { code: 'SI1-FR-PRO1', titleFr: 'Français Professionnel 1', titleAr: 'الفرنسية المهنية 1', profId: 'prof-imen-nciri', groups: [...SI1_GROUPS, ...TIC1_GROUPS] },
  'crs-si1-dig-skills': { code: 'SI1-DIG-SKILLS', titleFr: 'Digital Skills', titleAr: 'المهارات الرقمية', profId: 'prof-amine-dali', groups: [...SI1_GROUPS, ...TIC1_GROUPS] },
  'crs-tic1-algo-prog': { code: 'TIC1-ALGO-PROG', titleFr: 'Algorithme et programmation', titleAr: 'الخوارزميات والبرمجة', profId: 'prof-rania-chakroun', groups: TIC1_GROUPS },
  'crs-tic1-circ': { code: 'TIC1-CIRC', titleFr: 'Circuits électriques', titleAr: 'الدوائر الكهربائية', profId: 'prof-sobhi-hcini', groups: TIC1_GROUPS },
  'crs-tic1-elec-ana': { code: 'TIC1-ELEC-ANA', titleFr: 'Electronique analogique', titleAr: 'الإلكترونيات التماثلية', profId: 'prof-khlifi-awatef', groups: TIC1_GROUPS },
  'crs-tic1-electro-mag': { code: 'TIC1-ELEC-MAG', titleFr: 'Electrostatique et magnétostatique', titleAr: 'الكهرباء الساكنة والمغناطيسية الساكنة', profId: 'prof-aref-omri', groups: TIC1_GROUPS },
  'crs-tic1-ondes': { code: 'TIC1-ONDES', titleFr: 'Ondes et vibrations', titleAr: 'الأمواج والاهتزازات', profId: 'prof-salah-bouazizi', groups: TIC1_GROUPS },
  'crs-tic1-sys-exp-1': { code: 'TIC1-SYS-EXP-1', titleFr: "Système d'exploitation 1", titleAr: 'نظام التشغيل 1', profId: 'prof-ahlem-khlifi', groups: TIC1_GROUPS },
  'crs-tic2-anglais-3': { code: 'TIC2-ANGLAIS-3', titleFr: 'Anglais 3', titleAr: 'الإنجليزية 3', profId: 'prof-khawla-mabrouk', groups: TIC2_GROUPS },
  'crs-tic2-archi-micro': { code: 'TIC2-ARCHI-MICRO', titleFr: 'Architecture des microcontrôleurs', titleAr: 'بنية المتحكمات الدقيقة', profId: 'prof-wadhah-ayadi', groups: TIC2_GROUPS },
  'crs-tic2-auto': { code: 'TIC2-AUTO', titleFr: 'Automatique', titleAr: 'التحكم الآلي', profId: 'prof-chawki-guesmi', groups: TIC2_GROUPS },
  'crs-tic2-fonc-elec': { code: 'TIC2-FONC-ELEC', titleFr: 'Fonctions électroniques analogiques', titleAr: 'الدوال الإلكترونية التماثلية', profId: 'prof-wadhah-ayadi', groups: TIC2_GROUPS },
  'crs-tic2-instru': { code: 'TIC2-INSTRU', titleFr: 'Instrumentation et Métrologie', titleAr: 'القياس والمترولوجيا', profId: 'prof-slah-eddine-mansouri', groups: TIC2_GROUPS },
  'crs-tic2-tech-comm': { code: 'TIC2-TECH-COMM', titleFr: 'Techniques de communication', titleAr: 'تقنيات الاتصال', profId: 'prof-imen-nciri', groups: TIC2_GROUPS },
  'crs-tic2-trait-images': { code: 'TIC2-TRAIT-IMG', titleFr: "Traitement d'images", titleAr: 'معالجة الصور', profId: 'prof-rania-chakroun', groups: TIC2_GROUPS },
  'crs-tic2-trait-parole': { code: 'TIC2-TRAIT-PAROLE', titleFr: 'Traitement de la parole', titleAr: 'معالجة الكلام', profId: 'prof-rania-chakroun', groups: TIC2_GROUPS },
  'crs-tic2-trait-signal': { code: 'TIC2-TRAIT-SIG', titleFr: 'Traitement du signal analogique', titleAr: 'معالجة الإشارة التماثلية', profId: 'prof-zakia-jellali', groups: TIC2_GROUPS },
  'crs-tic2-trans': { code: 'TIC2-TRANS', titleFr: 'Transmission des données', titleAr: 'نقل البيانات', profId: 'prof-emna-hajlaoui', groups: TIC2_GROUPS },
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
  'prof-yassine-jabli': { nameFr: 'Yassine Jabli', nameAr: 'ياسين الجابلي' },
  'prof-nourben-massaoudi': { nameFr: 'Nourben Massaoudi', nameAr: 'نوربن المسعودي' },
  'prof-khouloud-hamdouni': { nameFr: 'Khouloud Hamdouni', nameAr: 'خلود الحمدوني' },
  'prof-emna-hajlaoui': { nameFr: 'Emna Hajlaoui', nameAr: 'أمنة الحجلاوي' },
  'prof-marwa-kadri': { nameFr: 'Marwa Kadri', nameAr: 'مروى قادري' },
  'prof-slah-eddine-mansouri': { nameFr: 'Slah Eddine Mansouri', nameAr: 'صلاح الدين المنصوري' },
  'prof-darine-harrabi': { nameFr: 'Darine Harrabi', nameAr: 'دارين الحرابي' },
  'prof-wadhah-ayadi': { nameFr: 'Wadhah Ayadi', nameAr: 'وضاح العيادي' },
  'prof-chawki-guesmi': { nameFr: 'Chawki Guesmi', nameAr: 'شوقي القسمي' },
  'prof-khawla-mabrouk': { nameFr: 'Khawla Mabrouk', nameAr: 'خولة مبروك' },
  'prof-sobhi-hcini': { nameFr: 'Sobhi Hcini', nameAr: 'صبحي الحسيني' },
  'prof-rania-rebhi': { nameFr: 'Rania Rebhi', nameAr: 'رانيا الربحي' },
  'prof-salah-bouazizi': { nameFr: 'Salah Bouazizi', nameAr: 'صالح بوعزيزي' },
  'prof-boulbaba-ghanmi': { nameFr: 'Boulbaba Ghanmi', nameAr: 'بولبابة الغانمي' },
  'prof-aref-omri': { nameFr: 'Aref Omri', nameAr: 'عارف العمري' },
  'prof-saida-nciri': { nameFr: 'Saida Nciri', nameAr: 'سعيدة النصيري' },
  'prof-zied-nciri': { nameFr: 'Zied Nciri', nameAr: 'زياد النصيري' },
  'prof-basma-rabhi': { nameFr: 'Basma Rabhi', nameAr: 'بسمة الربحي' },
  'prof-slimi-mahdia': { nameFr: 'Slimi Mahdia', nameAr: 'سليمي مهدية' },
  'prof-khlifi-awatef': { nameFr: 'Khlifi Awatef', nameAr: 'الخليفي عواطف' },
  'prof-fakher-hcini': { nameFr: 'Fakher Hcini', nameAr: 'فاخر الحسيني' },
  'prof-noura-salhi': { nameFr: 'Noura Salhi', nameAr: 'نورة الصالحي' },
  'prof-lotfi-bannani': { nameFr: 'Lotfi Bannani', nameAr: 'لطفي البناني' },
  'prof-sameh-abdellaoui': { nameFr: 'Sameh Abdellaoui', nameAr: 'سامح العبدلاوي' },
  'prof-slah-rabaoui': { nameFr: 'Slah Rabaoui', nameAr: 'صلاح الرباعوي' },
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
  // --- SI1-Gr3 (TP5+TP6) — Lun ---
  ['tt-si1-g3-1-0', 'crs-si1-ana-1', 'prof-kadri-abdaoui', 'grp-si1-g3', 'Salle 4', 1, 510, 600, 'TD'],
  ['tt-si1-g3-1-1', 'crs-si1-log-form', 'prof-aymen-chaabouni', 'grp-si1-g3', 'Amphi', 1, 610, 700, 'CM'],
  ['tt-si1-g3-1-3', 'crs-si1-sys-log', 'prof-dhahri-salah', 'grp-si1-g3', 'Salle 4', 1, 810, 900, 'TD'],
  ['tt-si1-g3-1-4', 'crs-si1-etud-univ', 'prof-slimani-melki', 'grp-si1-g3', 'L1', 1, 910, 1000, 'CI'],
  ['tt-si1-g3-1-5', 'crs-si1-tech-mult', 'prof-fatma-elmnawer', 'grp-si1-g3', 'Info 1', 1, 1010, 1100, 'TP'],
  // --- SI1-Gr3 — Mar ---
  ['tt-si1-g3-2-0', 'crs-si1-sys-exp', 'prof-bassem-hadj-kacem', 'grp-si1-g3', 'Amphi', 2, 510, 600, 'CM'],
  ['tt-si1-g3-2-1', 'crs-si1-log-form', 'prof-aymen-chaabouni', 'grp-si1-g3', 'Salle 3', 2, 610, 700, 'TD'],
  ['tt-si1-g3-2-3', 'crs-si1-ana-1', 'prof-kadri-abdaoui', 'grp-si1-g3', 'Amphi', 2, 810, 900, 'CM'],
  ['tt-si1-g3-2-4', 'crs-si1-alg-1', 'prof-ayada-jerbi', 'grp-si1-g3', 'Salle 4', 2, 910, 1000, 'TD'],
  ['tt-si1-g3-2-5', 'crs-si1-dig-skills', 'prof-amine-dali', 'grp-si1-g3', 'Labo Telecom 2', 2, 1010, 1100, 'CI'],
  // --- SI1-Gr3 — Mer ---
  ['tt-si1-g3-3-0', 'crs-si1-atelier', 'prof-fatma-elmnawer', 'grp-si1-g3', 'Info 1', 3, 510, 600, 'TP'],
  ['tt-si1-g3-3-1', 'crs-si1-atelier', 'prof-ahlem-khlifi', 'grp-si1-g3', 'Info 6', 3, 610, 700, 'TP'],
  ['tt-si1-g3-3-2', 'crs-si1-sys-log', 'prof-dhahri-salah', 'grp-si1-g3', 'Amphi', 3, 710, 800, 'CM'],
  // --- SI1-Gr3 — Jeu ---
  ['tt-si1-g3-4-0-a', 'crs-si1-atelier', 'prof-rania-chakroun', 'grp-si1-g3', 'Amphi', 4, 510, 600, 'CM'],
  ['tt-si1-g3-4-0-b', 'crs-si1-atelier', 'prof-ahlem-khlifi', 'grp-si1-g3', 'Info 4', 4, 510, 600, 'TP'],
  ['tt-si1-g3-4-1', 'crs-si1-sys-log', 'prof-dhahri-salah', 'grp-si1-g3', 'Amphi', 4, 610, 700, 'CM'],
  ['tt-si1-g3-4-3', 'crs-si1-algo-sd', 'prof-nabila-daly', 'grp-si1-g3', 'L2', 4, 810, 900, 'TD'],
  ['tt-si1-g3-4-4', 'crs-si1-alg-1', 'prof-ayada-jerbi', 'grp-si1-g3', 'Amphi', 4, 910, 1000, 'CM'],
  ['tt-si1-g3-4-5', 'crs-si1-sys-exp', 'prof-adel-ben-ali', 'grp-si1-g3', 'Info 1', 4, 1010, 1100, 'TP'],
  // --- SI1-Gr3 — Ven ---
  ['tt-si1-g3-5-1', 'crs-si1-algo-sd', 'prof-samar-bouazizi', 'grp-si1-g3', 'Amphi', 5, 610, 700, 'CM'],
  ['tt-si1-g3-5-3', 'crs-si1-tech-mult', 'prof-rihab-saidi', 'grp-si1-g3', 'Info 4', 5, 810, 900, 'TP'],
  ['tt-si1-g3-5-4', 'crs-si1-tech-mult', 'prof-zakia-jellali', 'grp-si1-g3', 'Amphi', 5, 910, 1000, 'CM'],
  ['tt-si1-g3-5-5', 'crs-si1-sys-exp', 'prof-adel-ben-ali', 'grp-si1-g3', 'Info 2', 5, 1010, 1100, 'TP'],
  // --- SI1-Gr3 — Sam ---
  ['tt-si1-g3-6-0', 'crs-si1-fr-pro1', 'prof-yassine-jabli', 'grp-si1-g3', 'Salle 4', 6, 510, 600, 'TD'],
  ['tt-si1-g3-6-1-a', 'crs-si1-sys-log', 'prof-adel-amri', 'grp-si1-g3', 'LP3', 6, 610, 700, 'TP'],
  ['tt-si1-g3-6-1-b', 'crs-si1-sys-log', 'prof-adel-amri', 'grp-si1-g3', 'LP3', 6, 610, 700, 'TP'],
  ['tt-si1-g3-6-2', 'crs-si1-atelier', 'prof-fatma-elmnawer', 'grp-si1-g3', 'Info 3', 6, 710, 800, 'TP'],
  // --- SI1-Gr4 (TP7+TP8) — Lun ---
  ['tt-si1-g4-1-0', 'crs-si1-log-form', 'prof-aymen-chaabouni', 'grp-si1-g4', 'Amphi', 1, 510, 600, 'CM'],
  ['tt-si1-g4-1-1', 'crs-si1-ana-1', 'prof-kadri-abdaoui', 'grp-si1-g4', 'Salle 2', 1, 610, 700, 'TD'],
  ['tt-si1-g4-1-3', 'crs-si1-sys-exp', 'prof-bassem-hadj-kacem', 'grp-si1-g4', 'Amphi', 1, 810, 900, 'CM'],
  ['tt-si1-g4-1-4-a', 'crs-si1-tech-mult', 'prof-fatma-elmnawer', 'grp-si1-g4', 'Labo Telecom 2', 1, 910, 1000, 'TP'],
  ['tt-si1-g4-1-4-b', 'crs-si1-atelier', 'prof-nourben-massaoudi', 'grp-si1-g4', 'Info 4', 1, 910, 1000, 'TP'],
  ['tt-si1-g4-1-5', 'crs-si1-atelier', 'prof-nourben-massaoudi', 'grp-si1-g4', 'Info 2', 1, 1010, 1100, 'TP'],
  // --- SI1-Gr4 — Mar ---
  ['tt-si1-g4-2-0', 'crs-si1-log-form', 'prof-aymen-chaabouni', 'grp-si1-g4', 'L2', 2, 510, 600, 'TD'],
  ['tt-si1-g4-2-1', 'crs-si1-ana-1', 'prof-kadri-abdaoui', 'grp-si1-g4', 'Amphi', 2, 610, 700, 'CM'],
  ['tt-si1-g4-2-3', 'crs-si1-alg-1', 'prof-ayada-jerbi', 'grp-si1-g4', 'Salle 1', 2, 810, 900, 'TD'],
  ['tt-si1-g4-2-5', 'crs-si1-sys-log', 'prof-dhahri-salah', 'grp-si1-g4', 'Amphi', 2, 1010, 1100, 'CM'],
  // --- SI1-Gr4 — Mer ---
  ['tt-si1-g4-3-0', 'crs-si1-dig-skills', 'prof-amine-dali', 'grp-si1-g4', 'Info 6', 3, 510, 600, 'CI'],
  ['tt-si1-g4-3-1-a', 'crs-si1-atelier', 'prof-fatma-elmnawer', 'grp-si1-g4', 'Info 2', 3, 610, 700, 'TP'],
  ['tt-si1-g4-3-1-b', 'crs-si1-sys-exp', 'prof-maha-hamdi', 'grp-si1-g4', 'Info 4', 3, 610, 700, 'TP'],
  ['tt-si1-g4-3-2-a', 'crs-si1-tech-mult', 'prof-fatma-elmnawer', 'grp-si1-g4', 'Info 4', 3, 710, 800, 'TP'],
  ['tt-si1-g4-3-2-b', 'crs-si1-sys-exp', 'prof-maha-hamdi', 'grp-si1-g4', 'Info 1', 3, 710, 800, 'TP'],
  // --- SI1-Gr4 — Jeu ---
  ['tt-si1-g4-4-0-a', 'crs-si1-atelier', 'prof-rania-chakroun', 'grp-si1-g4', 'Amphi', 4, 510, 600, 'CM'],
  ['tt-si1-g4-4-0-b', 'crs-si1-sys-log', 'prof-dhahri-salah', 'grp-si1-g4', 'L2', 4, 510, 600, 'TD'],
  ['tt-si1-g4-4-1', 'crs-si1-sys-log', 'prof-dhahri-salah', 'grp-si1-g4', 'Amphi', 4, 610, 700, 'CM'],
  ['tt-si1-g4-4-3', 'crs-si1-alg-1', 'prof-ayada-jerbi', 'grp-si1-g4', 'Amphi', 4, 810, 900, 'CM'],
  ['tt-si1-g4-4-4', 'crs-si1-algo-sd', 'prof-nabila-daly', 'grp-si1-g4', 'Salle B', 4, 910, 1000, 'TD'],
  // --- SI1-Gr4 — Ven ---
  ['tt-si1-g4-5-0', 'crs-si1-algo-sd', 'prof-samar-bouazizi', 'grp-si1-g4', 'Amphi', 5, 510, 600, 'CM'],
  ['tt-si1-g4-5-1', 'crs-si1-atelier', 'prof-fatma-elmnawer', 'grp-si1-g4', 'Labo Telecom 2', 5, 610, 700, 'TP'],
  ['tt-si1-g4-5-3', 'crs-si1-tech-mult', 'prof-zakia-jellali', 'grp-si1-g4', 'Amphi', 5, 810, 900, 'CM'],
  ['tt-si1-g4-5-4', 'crs-si1-etud-univ', 'prof-slimani-melki', 'grp-si1-g4', 'Salle 7', 5, 910, 1000, 'CI'],
  // --- SI1-Gr4 — Sam ---
  ['tt-si1-g4-6-0-a', 'crs-si1-sys-log', 'prof-adel-amri', 'grp-si1-g4', 'Labo Electro', 6, 510, 600, 'TP'],
  ['tt-si1-g4-6-0-b', 'crs-si1-sys-log', 'prof-adel-amri', 'grp-si1-g4', 'Labo Electro', 6, 510, 600, 'TP'],
  ['tt-si1-g4-6-1', 'crs-si1-fr-pro1', 'prof-yassine-jabli', 'grp-si1-g4', 'Salle A', 6, 610, 700, 'TD'],
  // --- SI1-Gr5 (TP9+TP10) — Lun ---
  ['tt-si1-g5-1-0', 'crs-si1-log-form', 'prof-aymen-chaabouni', 'grp-si1-g5', 'Amphi', 1, 510, 600, 'CM'],
  ['tt-si1-g5-1-1', 'crs-si1-atelier', 'prof-ahlem-khlifi', 'grp-si1-g5', 'Info 4', 1, 610, 700, 'TP'],
  ['tt-si1-g5-1-3', 'crs-si1-sys-exp', 'prof-bassem-hadj-kacem', 'grp-si1-g5', 'Amphi', 1, 810, 900, 'CM'],
  ['tt-si1-g5-1-4-a', 'crs-si1-sys-log', 'prof-dhahri-salah', 'grp-si1-g5', 'Salle 1', 1, 910, 1000, 'TD'],
  ['tt-si1-g5-1-4-b', 'crs-si1-atelier', 'prof-ahlem-khlifi', 'grp-si1-g5', 'Info 6', 1, 910, 1000, 'TP'],
  ['tt-si1-g5-1-5', 'crs-si1-etud-univ', 'prof-slimani-melki', 'grp-si1-g5', 'L2', 1, 1010, 1100, 'CI'],
  // --- SI1-Gr5 — Mar ---
  ['tt-si1-g5-2-0', 'crs-si1-alg-1', 'prof-ayada-jerbi', 'grp-si1-g5', 'Salle C', 2, 510, 600, 'TD'],
  ['tt-si1-g5-2-1', 'crs-si1-ana-1', 'prof-kadri-abdaoui', 'grp-si1-g5', 'Amphi', 2, 610, 700, 'CM'],
  ['tt-si1-g5-2-3', 'crs-si1-sys-exp', 'prof-maha-hamdi', 'grp-si1-g5', 'Info 4', 2, 810, 900, 'TP'],
  ['tt-si1-g5-2-4', 'crs-si1-dig-skills', 'prof-amine-dali', 'grp-si1-g5', 'Labo Telecom 2', 2, 910, 1000, 'CI'],
  ['tt-si1-g5-2-5', 'crs-si1-sys-log', 'prof-dhahri-salah', 'grp-si1-g5', 'Amphi', 2, 1010, 1100, 'CM'],
  // --- SI1-Gr5 — Mer ---
  ['tt-si1-g5-3-0', 'crs-si1-sys-exp', 'prof-maha-hamdi', 'grp-si1-g5', 'Info 3', 3, 510, 600, 'TP'],
  ['tt-si1-g5-3-1', 'crs-si1-log-form', 'prof-aymen-chaabouni', 'grp-si1-g5', 'Salle 1', 3, 610, 700, 'TD'],
  ['tt-si1-g5-3-2', 'crs-si1-ana-1', 'prof-kadri-abdaoui', 'grp-si1-g5', 'Salle 4', 3, 710, 800, 'TD'],
  // --- SI1-Gr5 — Jeu ---
  ['tt-si1-g5-4-0', 'crs-si1-atelier', 'prof-rania-chakroun', 'grp-si1-g5', 'Amphi', 4, 510, 600, 'CM'],
  ['tt-si1-g5-4-1-a', 'crs-si1-sys-log', 'prof-dhahri-salah', 'grp-si1-g5', 'Amphi', 4, 610, 700, 'CM'],
  ['tt-si1-g5-4-1-b', 'crs-si1-sys-log', 'prof-adel-amri', 'grp-si1-g5', 'LP3', 4, 610, 700, 'TP'],
  ['tt-si1-g5-4-3', 'crs-si1-alg-1', 'prof-ayada-jerbi', 'grp-si1-g5', 'Amphi', 4, 810, 900, 'CM'],
  ['tt-si1-g5-4-4-a', 'crs-si1-tech-mult', 'prof-rihab-saidi', 'grp-si1-g5', 'Info 4', 4, 910, 1000, 'TP'],
  ['tt-si1-g5-4-4-b', 'crs-si1-sys-log', 'prof-adel-amri', 'grp-si1-g5', 'LP3', 4, 910, 1000, 'TP'],
  // --- SI1-Gr5 — Ven ---
  ['tt-si1-g5-5-0', 'crs-si1-algo-sd', 'prof-samar-bouazizi', 'grp-si1-g5', 'Amphi', 5, 510, 600, 'CM'],
  ['tt-si1-g5-5-1', 'crs-si1-algo-sd', 'prof-nabila-daly', 'grp-si1-g5', 'Salle A', 5, 610, 700, 'TD'],
  ['tt-si1-g5-5-3', 'crs-si1-tech-mult', 'prof-zakia-jellali', 'grp-si1-g5', 'Amphi', 5, 810, 900, 'CM'],
  ['tt-si1-g5-5-4-a', 'crs-si1-tech-mult', 'prof-rihab-saidi', 'grp-si1-g5', 'Info 1', 5, 910, 1000, 'TP'],
  ['tt-si1-g5-5-4-b', 'crs-si1-atelier', 'prof-khouloud-hamdouni', 'grp-si1-g5', 'Info 4', 5, 910, 1000, 'TP'],
  ['tt-si1-g5-5-5', 'crs-si1-atelier', 'prof-khouloud-hamdouni', 'grp-si1-g5', 'Info 3', 5, 1010, 1100, 'TP'],
  // --- SI1-Gr5 — Sam ---
  ['tt-si1-g5-6-2', 'crs-si1-fr-pro1', 'prof-yassine-jabli', 'grp-si1-g5', 'Salle 3', 6, 710, 800, 'TD'],
  // --- TIC2 Gr1 (TP1+TP2) — Lun ---
  ['tt-tic2-g1-1-0-a', 'crs-tic2-trans', 'prof-emna-hajlaoui', 'grp-tic2-g1', 'Salle 1', 1, 510, 600, 'TD'],
  ['tt-tic2-g1-1-0-b', 'crs-tic2-fonc-elec', 'prof-sayda-messaoudi', 'grp-tic2-g1', 'LP3', 1, 510, 600, 'TP'],
  ['tt-tic2-g1-1-1', 'crs-tic2-trait-images', 'prof-marwa-kadri', 'grp-tic2-g1', 'Labo Telecom 2', 1, 610, 700, 'TP'],
  ['tt-tic2-g1-1-3', 'crs-tic2-tech-comm', 'prof-imen-nciri', 'grp-tic2-g1', 'Salle 7', 1, 810, 900, 'TD'],
  ['tt-tic2-g1-1-4', 'crs-tic2-trait-images', 'prof-marwa-kadri', 'grp-tic2-g1', 'Info 2', 1, 910, 1000, 'TP'],
  ['tt-tic2-g1-1-5-a', 'crs-tic2-instru', 'prof-darine-harrabi', 'grp-tic2-g1', 'Labo Phys 2', 1, 1010, 1100, 'TP'],
  ['tt-tic2-g1-1-5-b', 'crs-tic2-instru', 'prof-darine-harrabi', 'grp-tic2-g1', 'Labo Phys 2', 1, 1010, 1100, 'TP'],
  // --- TIC2 Gr1 — Mar ---
  ['tt-tic2-g1-2-0-a', 'crs-tic2-trait-parole', 'prof-marwa-kadri', 'grp-tic2-g1', 'Info 3', 2, 510, 600, 'TP'],
  ['tt-tic2-g1-2-0-b', 'crs-tic2-trait-signal', 'prof-zakia-jellali', 'grp-tic2-g1', 'Info 2', 2, 510, 600, 'TP'],
  ['tt-tic2-g1-2-1-a', 'crs-tic2-trait-parole', 'prof-marwa-kadri', 'grp-tic2-g1', 'Info 3', 2, 610, 700, 'TP'],
  ['tt-tic2-g1-2-1-b', 'crs-tic2-trait-signal', 'prof-zakia-jellali', 'grp-tic2-g1', 'Info 1', 2, 610, 700, 'TP'],
  ['tt-tic2-g1-2-3', 'crs-tic2-trait-signal', 'prof-zakia-jellali', 'grp-tic2-g1', 'Salle 2', 2, 810, 900, 'TD'],
  ['tt-tic2-g1-2-4', 'crs-tic2-instru', 'prof-slah-eddine-mansouri', 'grp-tic2-g1', 'Salle B', 2, 910, 1000, 'CM'],
  ['tt-tic2-g1-2-5-a', 'crs-tic2-instru', 'prof-slah-eddine-mansouri', 'grp-tic2-g1', 'Salle 4', 2, 1010, 1100, 'TD'],
  ['tt-tic2-g1-2-5-b', 'crs-tic2-fonc-elec', 'prof-sayda-messaoudi', 'grp-tic2-g1', 'LP3', 2, 1010, 1100, 'TP'],
  // --- TIC2 Gr1 — Mer ---
  ['tt-tic2-g1-3-0', 'crs-tic2-trans', 'prof-emna-hajlaoui', 'grp-tic2-g1', 'Salle 4', 3, 510, 600, 'CM'],
  ['tt-tic2-g1-3-1-a', 'crs-tic2-trans', 'prof-emna-hajlaoui', 'grp-tic2-g1', 'Info 1', 3, 610, 700, 'TP'],
  ['tt-tic2-g1-3-1-b', 'crs-tic2-trans', 'prof-emna-hajlaoui', 'grp-tic2-g1', 'Info 3', 3, 610, 700, 'TP'],
  ['tt-tic2-g1-3-2', 'crs-tic2-anglais-3', 'prof-khawla-mabrouk', 'grp-tic2-g1', 'Salle E', 3, 710, 800, 'TD'],
  // --- TIC2 Gr1 — Jeu ---
  ['tt-tic2-g1-4-0', 'crs-tic2-trait-signal', 'prof-zakia-jellali', 'grp-tic2-g1', 'Salle B', 4, 510, 600, 'CM'],
  ['tt-tic2-g1-4-1-a', 'crs-tic2-trait-images', 'prof-rania-chakroun', 'grp-tic2-g1', 'Salle E', 4, 610, 700, 'CM'],
  ['tt-tic2-g1-4-1-b', 'crs-tic2-trait-parole', 'prof-rania-chakroun', 'grp-tic2-g1', 'Salle E', 4, 610, 700, 'CM'],
  ['tt-tic2-g1-4-3', 'crs-tic2-fonc-elec', 'prof-wadhah-ayadi', 'grp-tic2-g1', 'Salle 8', 4, 810, 900, 'CM'],
  ['tt-tic2-g1-4-4', 'crs-tic2-fonc-elec', 'prof-wadhah-ayadi', 'grp-tic2-g1', 'Salle 2', 4, 910, 1000, 'TD'],
  ['tt-tic2-g1-4-5', 'crs-tic2-archi-micro', 'prof-wadhah-ayadi', 'grp-tic2-g1', 'Salle D', 4, 1010, 1100, 'TD'],
  // --- TIC2 Gr1 — Ven ---
  ['tt-tic2-g1-5-0', 'crs-tic2-auto', 'prof-chawki-guesmi', 'grp-tic2-g1', 'Salle E', 5, 510, 600, 'CM'],
  ['tt-tic2-g1-5-1', 'crs-tic2-archi-micro', 'prof-wadhah-ayadi', 'grp-tic2-g1', 'Salle D', 5, 610, 700, 'CM'],
  ['tt-tic2-g1-5-3', 'crs-tic2-auto', 'prof-chawki-guesmi', 'grp-tic2-g1', 'Salle E', 5, 810, 900, 'TD'],
  ['tt-tic2-g1-5-4', 'crs-tic2-auto', 'prof-chawki-guesmi', 'grp-tic2-g1', 'Info 3', 5, 910, 1000, 'TP'],
  // --- TIC2 Gr1 — Sam ---
  ['tt-tic2-g1-6-1', 'crs-tic2-auto', 'prof-chawki-guesmi', 'grp-tic2-g1', 'Info 1', 6, 610, 700, 'TP'],
  // --- TIC 1-Gr1 (TP1+TP2) — Lun ---
  ['tt-tic1-g1-1-0', 'crs-tic1-circ', 'prof-sobhi-hcini', 'grp-tic1-g1', 'Salle 3', 1, 510, 600, 'TD'],
  ['tt-tic1-g1-1-1', 'crs-tic1-circ', 'prof-sobhi-hcini', 'grp-tic1-g1', 'Salle 3', 1, 610, 700, 'CM'],
  ['tt-tic1-g1-1-3-a', 'crs-tic1-circ', 'prof-darine-harrabi', 'grp-tic1-g1', 'Labo Phys 2', 1, 810, 1000, 'TP'],
  ['tt-tic1-g1-1-3-b', 'crs-tic1-circ', 'prof-darine-harrabi', 'grp-tic1-g1', 'Labo Physique 1', 1, 810, 1000, 'TP'],
  ['tt-tic1-g1-1-3-c', 'crs-tic1-elec-ana', 'prof-khlifi-awatef', 'grp-tic1-g1', 'Labo Physique 1', 1, 810, 1000, 'TP'],
  ['tt-tic1-g1-1-3-d', 'crs-tic1-elec-ana', 'prof-khlifi-awatef', 'grp-tic1-g1', 'Labo Electro', 1, 810, 1000, 'TP'],
  // --- TIC 1-Gr1 — Mar ---
  ['tt-tic1-g1-2-0', 'crs-tic1-elec-ana', 'prof-rania-rebhi', 'grp-tic1-g1', 'Salle E', 2, 510, 600, 'TD'],
  ['tt-tic1-g1-2-1', 'crs-tic1-ondes', 'prof-salah-bouazizi', 'grp-tic1-g1', 'Salle 8', 2, 610, 700, 'TD'],
  ['tt-tic1-g1-2-3', 'crs-tic1-algo-prog', 'prof-rania-chakroun', 'grp-tic1-g1', 'L1', 2, 810, 900, 'CM'],
  ['tt-tic1-g1-2-4', 'crs-si1-ana-1', 'prof-kadri-abdaoui', 'grp-tic1-g1', 'Salle E', 2, 910, 1000, 'TD'],
  // --- TIC 1-Gr1 — Mer ---
  ['tt-tic1-g1-3-0', 'crs-tic1-elec-ana', 'prof-khlifi-awatef', 'grp-tic1-g1', 'Salle 3', 3, 510, 600, 'CM'],
  ['tt-tic1-g1-3-1', 'crs-si1-ana-1', 'prof-boulbaba-ghanmi', 'grp-tic1-g1', 'Salle 3', 3, 610, 700, 'CM'],
  ['tt-tic1-g1-3-2', 'crs-tic1-sys-exp-1', 'prof-ahlem-khlifi', 'grp-tic1-g1', 'Salle 3', 3, 710, 800, 'CM'],
  // --- TIC 1-Gr1 — Jeu ---
  ['tt-tic1-g1-4-0', 'crs-si1-alg-1', 'prof-boulbaba-ghanmi', 'grp-tic1-g1', 'Salle 3', 4, 510, 600, 'CM'],
  ['tt-tic1-g1-4-1', 'crs-tic1-ondes', 'prof-salah-bouazizi', 'grp-tic1-g1', 'Salle 3', 4, 610, 700, 'CM'],
  ['tt-tic1-g1-4-3', 'crs-si1-alg-1', 'prof-boulbaba-ghanmi', 'grp-tic1-g1', 'Salle 2', 4, 810, 900, 'TD'],
  ['tt-tic1-g1-4-4', 'crs-tic1-electro-mag', 'prof-aref-omri', 'grp-tic1-g1', 'Salle 3', 4, 910, 1000, 'TD'],
  ['tt-tic1-g1-4-5', 'crs-si1-fr-pro1', 'prof-saida-nciri', 'grp-tic1-g1', 'Salle A', 4, 1010, 1100, 'CI'],
  // --- TIC 1-Gr1 — Ven ---
  ['tt-tic1-g1-5-0-a', 'crs-tic1-electro-mag', 'prof-fakher-hcini', 'grp-tic1-g1', 'Labo Physique 1', 5, 510, 700, 'TP'],
  ['tt-tic1-g1-5-0-b', 'crs-tic1-electro-mag', 'prof-fakher-hcini', 'grp-tic1-g1', 'Labo Physique 1', 5, 510, 700, 'TP'],
  ['tt-tic1-g1-5-3', 'crs-si1-etud-univ', 'prof-slimani-melki', 'grp-tic1-g1', 'Salle B', 5, 810, 900, 'TD'],
  ['tt-tic1-g1-5-4-a', 'crs-tic1-algo-prog', 'prof-zied-nciri', 'grp-tic1-g1', 'Info 6', 5, 910, 1000, 'TP'],
  ['tt-tic1-g1-5-4-b', 'crs-tic1-algo-prog', 'prof-zied-nciri', 'grp-tic1-g1', 'Info 6', 5, 910, 1000, 'TP'],
  ['tt-tic1-g1-5-5', 'crs-si1-dig-skills', 'prof-basma-rabhi', 'grp-tic1-g1', 'Info 6', 5, 1010, 1100, 'TD'],
  // --- TIC 1-Gr1 — Sam ---
  ['tt-tic1-g1-6-0', 'crs-tic1-electro-mag', 'prof-aref-omri', 'grp-tic1-g1', 'L2', 6, 510, 600, 'CM'],
  ['tt-tic1-g1-6-1', 'crs-tic1-sys-exp-1', 'prof-slimi-mahdia', 'grp-tic1-g1', 'Info 4', 6, 610, 700, 'TP'],
  ['tt-tic1-g1-6-2', 'crs-tic1-sys-exp-1', 'prof-slimi-mahdia', 'grp-tic1-g1', 'Info 6', 6, 710, 800, 'TP'],
  // --- TIC 1-Gr2 (TP3+TP4) — Lun ---
  ['tt-tic1-g2-1-0-a', 'crs-tic1-circ', 'prof-sobhi-hcini', 'grp-tic1-g2', 'L2', 1, 510, 600, 'TD'],
  ['tt-tic1-g2-1-0-b', 'crs-tic1-elec-ana', 'prof-khlifi-awatef', 'grp-tic1-g2', 'Labo Electro', 1, 510, 600, 'TP'],
  ['tt-tic1-g2-1-1', 'crs-tic1-circ', 'prof-sobhi-hcini', 'grp-tic1-g2', 'Salle 3', 1, 610, 700, 'CM'],
  ['tt-tic1-g2-1-3', 'crs-tic1-elec-ana', 'prof-rania-rebhi', 'grp-tic1-g2', 'Salle A', 1, 810, 900, 'TD'],
  ['tt-tic1-g2-1-4-a', 'crs-tic1-elec-ana', 'prof-rania-rebhi', 'grp-tic1-g2', 'LP3', 1, 910, 1000, 'TP'],
  ['tt-tic1-g2-1-4-b', 'crs-si1-ana-1', 'prof-kadri-abdaoui', 'grp-tic1-g2', 'Salle D', 1, 910, 1000, 'TD'],
  // --- TIC 1-Gr2 — Mar ---
  ['tt-tic1-g2-2-0-a', 'crs-tic1-circ', 'prof-fakher-hcini', 'grp-tic1-g2', 'Labo Physique 1', 2, 510, 700, 'TP'],
  ['tt-tic1-g2-2-0-b', 'crs-tic1-circ', 'prof-fakher-hcini', 'grp-tic1-g2', 'Labo Physique 1', 2, 510, 700, 'TP'],
  ['tt-tic1-g2-2-3', 'crs-tic1-algo-prog', 'prof-rania-chakroun', 'grp-tic1-g2', 'L1', 2, 810, 900, 'CM'],
  ['tt-tic1-g2-2-4', 'crs-tic1-sys-exp-1', 'prof-slah-rabaoui', 'grp-tic1-g2', 'Info 2', 2, 910, 1000, 'TP'],
  ['tt-tic1-g2-2-5', 'crs-tic1-sys-exp-1', 'prof-slah-rabaoui', 'grp-tic1-g2', 'Info 6', 2, 1010, 1100, 'TP'],
  // --- TIC 1-Gr2 — Mer ---
  ['tt-tic1-g2-3-0', 'crs-tic1-elec-ana', 'prof-khlifi-awatef', 'grp-tic1-g2', 'Salle 3', 3, 510, 600, 'CM'],
  ['tt-tic1-g2-3-1', 'crs-si1-ana-1', 'prof-boulbaba-ghanmi', 'grp-tic1-g2', 'Salle 3', 3, 610, 700, 'CM'],
  ['tt-tic1-g2-3-2', 'crs-tic1-sys-exp-1', 'prof-ahlem-khlifi', 'grp-tic1-g2', 'Salle 3', 3, 710, 800, 'CM'],
  // --- TIC 1-Gr2 — Jeu ---
  ['tt-tic1-g2-4-0', 'crs-si1-alg-1', 'prof-boulbaba-ghanmi', 'grp-tic1-g2', 'Salle 3', 4, 510, 600, 'CM'],
  ['tt-tic1-g2-4-1', 'crs-tic1-ondes', 'prof-salah-bouazizi', 'grp-tic1-g2', 'Salle 3', 4, 610, 700, 'CM'],
  ['tt-tic1-g2-4-3', 'crs-si1-alg-1', 'prof-boulbaba-ghanmi', 'grp-tic1-g2', 'Salle 2', 4, 810, 900, 'TD'],
  ['tt-tic1-g2-4-4', 'crs-si1-fr-pro1', 'prof-saida-nciri', 'grp-tic1-g2', 'Salle 1', 4, 910, 1000, 'CI'],
  ['tt-tic1-g2-4-5', 'crs-tic1-electro-mag', 'prof-aref-omri', 'grp-tic1-g2', 'Salle 2', 4, 1010, 1100, 'TD'],
  // --- TIC 1-Gr2 — Ven ---
  ['tt-tic1-g2-5-0', 'crs-tic1-ondes', 'prof-salah-bouazizi', 'grp-tic1-g2', 'L2', 5, 510, 600, 'TD'],
  ['tt-tic1-g2-5-1-a', 'crs-tic1-algo-prog', 'prof-noura-salhi', 'grp-tic1-g2', 'Info 3', 5, 610, 700, 'TP'],
  ['tt-tic1-g2-5-1-b', 'crs-tic1-algo-prog', 'prof-noura-salhi', 'grp-tic1-g2', 'Info 4', 5, 610, 700, 'TP'],
  ['tt-tic1-g2-5-3-a', 'crs-tic1-electro-mag', 'prof-lotfi-bannani', 'grp-tic1-g2', 'Labo Phys 2', 5, 810, 1000, 'TP'],
  ['tt-tic1-g2-5-3-b', 'crs-tic1-electro-mag', 'prof-fakher-hcini', 'grp-tic1-g2', 'Labo Physique 1', 5, 810, 1000, 'TP'],
  ['tt-tic1-g2-5-5', 'crs-si1-dig-skills', 'prof-basma-rabhi', 'grp-tic1-g2', 'Info 6', 5, 1010, 1100, 'TD'],
  // --- TIC 1-Gr2 — Sam ---
  ['tt-tic1-g2-6-0', 'crs-tic1-electro-mag', 'prof-aref-omri', 'grp-tic1-g2', 'L2', 6, 510, 600, 'CM'],
  ['tt-tic1-g2-6-1', 'crs-si1-etud-univ', 'prof-slimani-melki', 'grp-tic1-g2', 'Salle 3', 6, 610, 700, 'TD'],
  // --- TIC 1-Grp3 (TP5+TP6) — Lun ---
  ['tt-tic1-g3-1-0', 'crs-tic1-elec-ana', 'prof-rania-rebhi', 'grp-tic1-g3', 'Salle C', 1, 510, 600, 'TD'],
  ['tt-tic1-g3-1-1-a', 'crs-tic1-elec-ana', 'prof-rania-rebhi', 'grp-tic1-g3', 'Labo Electro', 1, 610, 700, 'TP'],
  ['tt-tic1-g3-1-1-b', 'crs-tic1-elec-ana', 'prof-rania-rebhi', 'grp-tic1-g3', 'Labo Electro', 1, 610, 700, 'TP'],
  ['tt-tic1-g3-1-3-a', 'crs-tic1-circ', 'prof-khlifi-awatef', 'grp-tic1-g3', 'Labo Phys 2', 1, 810, 1000, 'TP'],
  ['tt-tic1-g3-1-3-b', 'crs-tic1-circ', 'prof-khlifi-awatef', 'grp-tic1-g3', 'Labo Phys 2', 1, 810, 1000, 'TP'],
  ['tt-tic1-g3-1-5', 'crs-si1-fr-pro1', 'prof-imen-nciri', 'grp-tic1-g3', 'Salle D', 1, 1010, 1100, 'CI'],
  // --- TIC 1-Grp3 — Mar ---
  ['tt-tic1-g3-2-0-a', 'crs-tic1-circ', 'prof-khlifi-awatef', 'grp-tic1-g3', 'L2', 2, 510, 600, 'TD'],
  ['tt-tic1-g3-2-0-b', 'crs-si1-ana-1', 'prof-kadri-abdaoui', 'grp-tic1-g3', 'Salle 1', 2, 510, 600, 'TD'],
  ['tt-tic1-g3-2-1', 'crs-tic1-circ', 'prof-khlifi-awatef', 'grp-tic1-g3', 'L1', 2, 610, 700, 'CM'],
  ['tt-tic1-g3-2-3', 'crs-tic1-elec-ana', 'prof-dhahri-salah', 'grp-tic1-g3', 'L2', 2, 810, 900, 'CM'],
  ['tt-tic1-g3-2-4', 'crs-si1-ana-1', 'prof-boulbaba-ghanmi', 'grp-tic1-g3', 'L1', 2, 910, 1000, 'CM'],
  // --- TIC 1-Grp3 — Mer ---
  ['tt-tic1-g3-3-0', 'crs-tic1-sys-exp-1', 'prof-ahlem-khlifi', 'grp-tic1-g3', 'L1', 3, 510, 600, 'CM'],
  ['tt-tic1-g3-3-1', 'crs-tic1-ondes', 'prof-salah-bouazizi', 'grp-tic1-g3', 'Salle D', 3, 610, 700, 'TD'],
  // --- TIC 1-Grp3 — Jeu ---
  ['tt-tic1-g3-4-0', 'crs-tic1-ondes', 'prof-salah-bouazizi', 'grp-tic1-g3', 'L1', 4, 510, 600, 'CM'],
  ['tt-tic1-g3-4-1', 'crs-si1-alg-1', 'prof-boulbaba-ghanmi', 'grp-tic1-g3', 'L1', 4, 610, 700, 'CM'],
  ['tt-tic1-g3-4-3', 'crs-tic1-algo-prog', 'prof-rania-chakroun', 'grp-tic1-g3', 'L1', 4, 810, 900, 'CM'],
  ['tt-tic1-g3-4-4', 'crs-si1-alg-1', 'prof-boulbaba-ghanmi', 'grp-tic1-g3', 'Salle E', 4, 910, 1000, 'TD'],
  ['tt-tic1-g3-4-5', 'crs-si1-dig-skills', 'prof-basma-rabhi', 'grp-tic1-g3', 'Info 6', 4, 1010, 1100, 'TD'],
  // --- TIC 1-Grp3 — Ven ---
  ['tt-tic1-g3-5-0', 'crs-tic1-electro-mag', 'prof-aref-omri', 'grp-tic1-g3', 'L1', 5, 510, 600, 'CM'],
  ['tt-tic1-g3-5-1', 'crs-tic1-electro-mag', 'prof-aref-omri', 'grp-tic1-g3', 'Salle C', 5, 610, 700, 'TD'],
  ['tt-tic1-g3-5-3-a', 'crs-tic1-algo-prog', 'prof-noura-salhi', 'grp-tic1-g3', 'Info 3', 5, 810, 900, 'TP'],
  ['tt-tic1-g3-5-3-b', 'crs-tic1-algo-prog', 'prof-zied-nciri', 'grp-tic1-g3', 'Info 2', 5, 810, 900, 'TP'],
  ['tt-tic1-g3-5-4', 'crs-tic1-sys-exp-1', 'prof-sameh-abdellaoui', 'grp-tic1-g3', 'Info 5', 5, 910, 1000, 'TP'],
  ['tt-tic1-g3-5-5', 'crs-tic1-sys-exp-1', 'prof-sameh-abdellaoui', 'grp-tic1-g3', 'Info 1', 5, 1010, 1100, 'TP'],
  // --- TIC 1-Grp3 — Sam ---
  ['tt-tic1-g3-6-0-a', 'crs-tic1-electro-mag', 'prof-lotfi-bannani', 'grp-tic1-g3', 'Labo Phys 2', 6, 510, 700, 'TP'],
  ['tt-tic1-g3-6-0-b', 'crs-tic1-electro-mag', 'prof-lotfi-bannani', 'grp-tic1-g3', 'Labo Phys 2', 6, 510, 700, 'TP'],
  ['tt-tic1-g3-6-2', 'crs-si1-etud-univ', 'prof-slimani-melki', 'grp-tic1-g3', 'Salle 2', 6, 710, 800, 'TD'],
];

const NEW_STUDENTS = [
  { uid: 'demo-student-si1-g1', email: 'student.si1g1@moncampus.local', fullNameFr: 'Étudiant Démo SI1-Gr1', fullNameAr: 'طالب تجريبي SI1-Gr1', groupId: 'grp-si1-g1', studentCode: 'SI1-2026-001', preferredLocale: 'fr' as const },
  { uid: 'demo-student-si1-g2', email: 'student.si1g2@moncampus.local', fullNameFr: 'Étudiant Démo SI1-Gr2', fullNameAr: 'طالب تجريبي SI1-Gr2', groupId: 'grp-si1-g2', studentCode: 'SI1-2026-002', preferredLocale: 'ar' as const },
  { uid: 'demo-student-si1-g3', email: 'student.si1g3@moncampus.local', fullNameFr: 'Étudiant Démo SI1-Gr3', fullNameAr: 'طالب تجريبي SI1-Gr3', groupId: 'grp-si1-g3', studentCode: 'SI1-2026-003', preferredLocale: 'fr' as const },
  { uid: 'demo-student-si1-g4', email: 'student.si1g4@moncampus.local', fullNameFr: 'Étudiant Démo SI1-Gr4', fullNameAr: 'طالب تجريبي SI1-Gr4', groupId: 'grp-si1-g4', studentCode: 'SI1-2026-004', preferredLocale: 'ar' as const },
  { uid: 'demo-student-si1-g5', email: 'student.si1g5@moncampus.local', fullNameFr: 'Étudiant Démo SI1-Gr5', fullNameAr: 'طالب تجريبي SI1-Gr5', groupId: 'grp-si1-g5', studentCode: 'SI1-2026-005', preferredLocale: 'fr' as const },
  { uid: 'demo-student-tic1-g1', email: 'student.tic1g1@moncampus.local', fullNameFr: 'Étudiant Démo TIC1-Gr1', fullNameAr: 'طالب تجريبي TIC1-Gr1', groupId: 'grp-tic1-g1', studentCode: 'TIC1-2026-001', preferredLocale: 'ar' as const },
  { uid: 'demo-student-tic1-g2', email: 'student.tic1g2@moncampus.local', fullNameFr: 'Étudiant Démo TIC1-Gr2', fullNameAr: 'طالب تجريبي TIC1-Gr2', groupId: 'grp-tic1-g2', studentCode: 'TIC1-2026-002', preferredLocale: 'fr' as const },
  { uid: 'demo-student-tic1-g3', email: 'student.tic1g3@moncampus.local', fullNameFr: 'Étudiant Démo TIC1-Grp3', fullNameAr: 'طالب تجريبي TIC1-Grp3', groupId: 'grp-tic1-g3', studentCode: 'TIC1-2026-003', preferredLocale: 'ar' as const },
  { uid: 'demo-student-tic2-g1', email: 'student.tic2g1@moncampus.local', fullNameFr: 'Étudiant Démo TIC2-Gr1', fullNameAr: 'طالب تجريبي TIC2-Gr1', groupId: 'grp-tic2-g1', studentCode: 'TIC2-2026-001', preferredLocale: 'fr' as const },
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
  console.log('Seeding real timetables (all 9 groups, 246 entries, 27 courses)...');
  for (const [id, course] of Object.entries(COURSES)) {
    await adminDb.collection('courses').doc(id).set({
      code: course.code,
      titleFr: course.titleFr,
      titleAr: course.titleAr,
      departmentId: 'dept-math-info',
      professorId: course.profId,
      groupIds: course.groups,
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

