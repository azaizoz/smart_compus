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

## 4. Planned Phase 4+ Endpoints (Contract Placeholders)

- `POST /api/attendance/sessions` · `GET /api/attendance/sessions/:id/qr` · `POST /api/attendance/scan` · `POST /api/attendance/sessions/:id/close`
- `POST /api/timetable/:entryId/cancel` · `POST /api/timetable/:entryId/restore`
- `GET /api/conversations` · `POST /api/conversations/messages` · `POST /api/conversations/:id/read`
- `POST /api/chatbot/ask` · `POST /api/tickets` · `POST /api/clubs/requests` · `POST /api/digital-id/token`
