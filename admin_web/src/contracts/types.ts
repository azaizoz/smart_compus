export type UserRole = 'student' | 'professor' | 'admin';

export interface UserProfile {
  uid: string;
  email: string;
  fullNameFr: string;
  fullNameAr: string;
  role: UserRole;
  isActive: boolean;
  departmentId: string;
  groupId: string | null;
  studentCode: string | null;
  preferredLocale: 'fr' | 'ar';
}

export interface Department {
  id: string;
  code: string;
  nameFr: string;
  nameAr: string;
}

export interface Group {
  id: string;
  departmentId: string;
  code: string;
  level: string;
  nameFr: string;
  nameAr: string;
}

export interface Course {
  id: string;
  code: string;
  titleFr: string;
  titleAr: string;
  departmentId: string;
  professorId: string;
  groupIds: string[];
}

export interface TimetableEntry {
  id: string;
  courseId: string;
  courseCode: string;
  courseTitleFr: string;
  courseTitleAr: string;
  professorId: string;
  professorNameFr: string;
  professorNameAr: string;
  groupId: string;
  roomLabel: string;
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
  sessionType: 'CM' | 'TD' | 'TP';
  semester: string;
}

export interface Room {
  id: string;
  code: string;
  nameFr: string;
  type: 'amphi' | 'salle' | 'labo' | 'info';
}
