# Mon Campus — Shared Firestore Schema Contract

- **Firebase Project ID:** `mon-compus` (Spark / Local Emulator Suite)
- **Custom Claims (Strict Minimal):** `{ "role": "student" | "professor" | "admin", "isActive": boolean }`
- **Timezone:** `Africa/Tunis` (`YYYY-MM-DD` date keys, `startMinute` / `endMinute` integers `0..1439`, `dayOfWeek` ISO `1` = Monday .. `7` = Sunday)

## Phase 3 Active Collections

1. `users/{uid}`
   - `uid`, `email`, `fullNameFr`, `fullNameAr`, `role`, `isActive`, `departmentId`, `groupId` (nullable), `studentCode` (nullable), `preferredLocale` (`fr` | `ar`), `createdAt`, `updatedAt`
2. `departments/{deptId}`
   - `code`, `nameFr`, `nameAr`, `isActive`, `createdAt`
3. `groups/{groupId}`
   - `departmentId`, `code`, `level`, `nameFr`, `nameAr`, `academicYear`, `isActive`, `createdAt`
4. `courses/{courseId}`
   - `code`, `titleFr`, `titleAr`, `departmentId`, `professorId`, `groupIds[]`, `semester`, `isActive`, `createdAt`
5. `timetable_entries/{entryId}`
   - `courseId`, `courseCode`, `courseTitleFr`, `courseTitleAr`, `professorId`, `professorNameFr`, `professorNameAr`, `groupId`, `roomLabel`, `dayOfWeek`, `startMinute`, `endMinute`, `sessionType` (`CM` | `TD` | `TP`), `semester`, `isActive`, `createdAt`, `updatedAt`
6. `audit_logs/{logId}`
   - `action`, `actorId`, `actorRole`, `targetCollection`, `targetId`, `summary`, `metadata`, `createdAt`

## Reserved Collections (Locked by Default-Deny Rules Until Later Phases)

- `attendance_sessions`, `attendance_session_secrets`, `attendance_records`
- `class_cancellations` (+ `history` subcollection)
- `conversations` (+ `messages` subcollection)
- `announcements`, `academic_calendar`, `student_reminders`
- `digital_id_tokens`, `support_tickets`
- `clubs`, `club_memberships`, `club_event_requests`, `venue_reservations`, `venue_slot_locks`, `published_club_events`
- `chatbot_kb`, `notification_outbox`
- `users/{uid}/fcm_tokens/{tokenHash}`
