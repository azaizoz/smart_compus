# Mon Campus — Shared API Contracts (Developer 1, 2, 3)

**Base URL (Local Hackathon Backend):** `http://localhost:4001/api`
**Authentication:** `Authorization: Bearer <Firebase ID Token>` (from Firebase Auth Emulator on `localhost:9099`).
**Timezone Standard:** `Africa/Tunis` (`YYYY-MM-DD` dates, `startMinute`/`endMinute` in `0..1439`).

---

## 1. Auth & Profile

### `GET /api/me`
Returns the authenticated user's official profile + resolved group/department metadata.
- **Auth:** Any active authenticated user (`student`, `professor`, `admin`).
- **Response `200`:**
  ```json
  {
    "user": {
      "uid": "string",
      "email": "string",
      "fullNameFr": "string",
      "fullNameAr": "string",
      "role": "student | professor | admin",
      "isActive": true,
      "departmentId": "string",
      "groupId": "string | null",
      "studentCode": "string | null",
      "preferredLocale": "fr | ar"
    },
    "department": { "id": "string", "code": "string", "nameFr": "string", "nameAr": "string" },
    "group": { "id": "string", "code": "string", "nameFr": "string", "nameAr": "string", "level": "string" }
  }
  ```

### `PATCH /api/me/preferences`
Updates only non-sensitive user preferences (`preferredLocale`).
- **Body:** `{ "preferredLocale": "fr" | "ar" }`

---

## 2. Admin User & Role Management (Admin Only)

### `GET /api/admin/users`
Lists users (optional query `?role=student|professor|admin&groupId=...`).

### `POST /api/admin/users`
Creates Firebase Auth user, sets minimal Custom Claims `{ role, isActive }`, writes `users/{uid}`, logs `audit_logs`.
- **Body:**
  ```json
  {
    "email": "string",
    "password": "string (min 8 chars)",
    "fullNameFr": "string",
    "fullNameAr": "string",
    "role": "student | professor | admin",
    "departmentId": "string",
    "groupId": "string | null",
    "studentCode": "string | null",
    "preferredLocale": "fr | ar"
  }
  ```

### `PATCH /api/admin/users/:uid`
Updates official fields (`role`, `isActive`, `departmentId`, `groupId`, `studentCode`, `fullNameFr`, `fullNameAr`), syncs Custom Claims, writes `audit_logs`.

---

## 3. Academic Structure & Timetable

### `GET /api/academics/reference`
Returns active `departments`, `groups`, and `courses` (accessible to any active user for display labels).

### `POST /api/admin/departments` · `POST /api/admin/groups` · `POST /api/admin/courses`
Admin CRUD endpoints for academic entities (all validated via Zod and logged in `audit_logs`).

### `GET /api/timetable`
Role-scoped timetable fetch:
- **Student:** returns only entries matching the authenticated student's `users/{uid}.groupId`.
- **Professor:** returns only entries where `professorId == req.user.uid`.
- **Admin:** returns all entries (optional `?groupId=&professorId=`).
- **Response `200`:**
  ```json
  {
    "entries": [
      {
        "id": "string",
        "courseId": "string",
        "courseCode": "string",
        "courseTitleFr": "string",
        "courseTitleAr": "string",
        "professorId": "string",
        "professorNameFr": "string",
        "professorNameAr": "string",
        "groupId": "string",
        "roomLabel": "string",
        "dayOfWeek": 1,
        "startMinute": 510,
        "endMinute": 600,
        "sessionType": "CM | TD | TP",
        "semester": "S1-2026",
        "isActive": true
      }
    ]
  }
  ```

### `POST /api/admin/timetable` · `PATCH /api/admin/timetable/:id` · `DELETE /api/admin/timetable/:id`
Admin-only timetable management. Validates `courseId`, `groupId`, `dayOfWeek` (`1..7`), `0 <= startMinute < endMinute <= 1439`, and checks room/group overlaps before committing.

---

## 4. QR Attendance (Phase 4 — Implemented in `aziz`)

Signed, short-lived QR tokens. One session per timetable entry + date (`YYYY-MM-DD`, `Africa/Tunis`). The QR payload is `MC1:<sessionId>:<windowIndex>:<code6>:<sig16>`, HMAC-SHA256 signed with `QR_MASTER_SECRET_V1`, rotating every 60 s. Manual entry of the displayed `FACNA-XXXXXX` code is accepted as a fallback and resolved server-side against the student's own group. Scan outcomes: `ok` / `deja` / `expire` / `invalide` (same vocabulary as Amine's `marquerPresence`, now enforced by the backend and persisted in Firestore instead of memory).

### `POST /api/attendance/sessions` (professor)
Opens (or reopens, returning the existing open session) an attendance session for one of the professor's own timetable entries.
- **Body:** `{ "timetableEntryId": "string", "sessionDate": "YYYY-MM-DD" (optional, defaults to today) }`
- **Response `201`** (or `200` with `alreadyOpen: true`): `{ "session": { "id", "courseCode", "groupId", "roomLabel", "sessionDate", "status": "open", "presentCount": 0, ... }, "alreadyOpen": false }`

### `GET /api/attendance/sessions` (professor: own, admin: all)
Recent sessions, newest first (limit 20). **Response `200`:** `{ "sessions": [...] }`

### `GET /api/attendance/sessions/:id` (professor owner / admin)
Session plus the present students, newest scan first. **Response `200`:** `{ "session": {...}, "present": [{ "studentId", "studentCode", "studentFullNameFr", "scannedAt", "scannedAtMs" }] }`

### `GET /api/attendance/sessions/:id/qr` (professor owner / admin)
Current signed token; rotates the code when the 60 s window has elapsed.
- **Response `200`:** `{ "sessionId", "token": "MC1:...", "code": "FACNA-123456", "windowIndex", "expiresAtMs", "secondsLeft", "presentCount", "status": "open" }`
- **Response `410`:** session closed (`SESSION_CLOSED`).

### `POST /api/attendance/scan` (student)
Marks the student's presence. The record id is `<sessionId>_<studentUid>`, so a second scan is `deja`, not a duplicate row.
- **Body:** `{ "token": "MC1:... (scanned) | FACNA-123456 (typed)" }`
- **Response `200`:** `{ "result": "ok" | "deja" | "expire" | "invalide", "message", "session": { "id", "courseCode", "courseTitleFr", "courseTitleAr", "sessionDate" } | null, "scannedAtMs"? }`
- **Response `403`:** student is not in the session's group (`NOT_ENROLLED`).

### `POST /api/attendance/sessions/:id/close` (professor owner / admin)
Closes the session; later scans return `expire`. **Response `200`:** `{ "session": {..., "status": "closed" } }`

## 5. Planned Phase 4+ Endpoints (Contract Placeholders)

- `POST /api/timetable/:entryId/cancel` · `POST /api/timetable/:entryId/restore`
- `GET /api/conversations` · `POST /api/conversations/messages` · `POST /api/conversations/:id/read`
- `POST /api/chatbot/ask` · `POST /api/tickets` · `POST /api/clubs/requests` · `POST /api/digital-id/token`
