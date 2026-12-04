# Mon Campus

Mon Campus is a digital platform for students, professors and administration of the
Faculty of Sciences and Technologies of Sidi Bouzid (FST Sidi Bouzid), Tunisia.
It was built for a university hackathon.

The system has three parts:

- **Mobile app** (Android) for students.
- **Admin / Professor dashboard** (web).
- **Backend** (API) that checks permissions and talks to Firebase.

> Everything runs **locally** with the Firebase Emulator Suite. Nothing is deployed
> and no paid service is used.

## Table of contents

1. [Key rules](#1-key-rules)
2. [Architecture](#2-architecture)
3. [Tech stack](#3-tech-stack)
4. [Project structure](#4-project-structure)
5. [Current status](#5-current-status)
6. [Prerequisites](#6-prerequisites)
7. [First-time setup](#7-first-time-setup)
8. [How to run everything](#8-how-to-run-everything)
9. [Demo accounts](#9-demo-accounts)
10. [Troubleshooting](#10-troubleshooting)
11. [Security notes](#11-security-notes)
12. [Roadmap](#12-roadmap)
13. [Team](#13-team)

## 1. Key rules

- There is **no public sign-up**. Only the administration creates student and professor accounts.
- A student sees only their own data and the timetable of their group.
- A professor sees only their own courses and sessions.
- The administration has wider permissions.
- The **backend checks every sensitive action**. Hiding a button in the UI is not enough.
- Security is **default deny** with least privilege.
- Campus timezone: `Africa/Tunis`.

## 2. Architecture

```text
 Flutter app (Android)  --->\
                             >---> Backend (Express, port 4001) ---> Firebase Auth + Firestore
 React dashboard (web)  --->/                                         (local Emulator Suite)
```

- The apps log in with Firebase Auth and send the ID token to the backend
  (`Authorization: Bearer <token>`).
- The backend uses the Firebase Admin SDK. The Admin SDK bypasses Firestore
  Security Rules, so the backend must check roles and ownership itself.
- Firestore Security Rules are an extra layer. Clients cannot write sensitive data directly.

## 3. Tech stack

| Part | Technologies |
|---|---|
| Mobile app | Flutter, Dart, Riverpod, GoRouter, Arabic + French (RTL), package `tn.fstsbz.moncampus` |
| Dashboard | React, TypeScript, Vite, Tailwind CSS |
| Backend | Node.js, TypeScript, Express, Firebase Admin SDK, Zod |
| Firebase | Authentication, Cloud Firestore, Emulator Suite (Spark plan) |

## 4. Project structure

```text
smart-campus/
├── firebase/      Emulator config, Firestore rules, rules tests
├── backend/       Express API, seed script, tests
├── admin_web/     React dashboard for admin and professors
├── mobile_app/    Flutter Android app for students
└── docs/          API contracts and Firestore schema contract
```

Useful documents:

- `docs/api_contracts.md` : the API endpoints.
- `docs/firestore_schema_contract.md` : Firestore collections.

## 5. Current status

We separate three things: **implemented**, **verified by hand**, and **planned**.

### Verified by hand (we ran it and saw the result)

| Item | Result |
|---|---|
| Backend build | OK |
| `GET /health` | HTTP 200 |
| Firebase Auth + Firestore emulators | Running |
| Seed script | OK |
| Admin login on the web dashboard | OK |
| Android app builds and runs on an Android emulator | OK |
| Student login on the mobile app, timetable is shown | OK |

### Implemented in code but not fully tested

- Admin and professor dashboard screens.
- Endpoints: `/api/me`, `/api/admin/users`, academics and timetable endpoints.
- Firestore Security Rules.
- Tests files exist in the project, but we have not run a full test campaign.

### Planned only (not implemented yet)

QR attendance, class cancellations, messaging, FAQ chatbot, clubs, venue reservations,
notifications. See the [Roadmap](#12-roadmap).

A full end-to-end test of all roles and all features is planned after the mobile
app is complete.

## 6. Prerequisites

| Tool | Check command | Note |
|---|---|---|
| Node.js + npm | `node -v` and `npm -v` | For backend, dashboard, Firebase tools |
| Java (JDK) | `java -version` | Needed by the Firebase Emulator. We used OpenJDK 21 |
| Flutter | `flutter --version` | We used 3.50.1 (stable) |
| Android Studio + Android SDK + one AVD | `flutter doctor` | To run the Android emulator |

`flutter doctor` may complain about Chrome. You can ignore it, we do not build for web with Flutter.

## 7. First-time setup

Run these commands once.

From the project root `smart-campus/`:

```bash
npm --prefix firebase install
npm --prefix backend install
npm --prefix admin_web install
```

These commands install the Node dependencies.

Optional environment files (the code has safe local defaults, so this is optional for now):

```bash
cp backend/.env.example backend/.env
cp admin_web/.env.example admin_web/.env
```

Never commit a real `.env` file. `.env` is ignored by Git.

Backend variables: `PORT` (4001), `CORS_ORIGIN` (the dashboard URL),
`FIREBASE_PROJECT_ID`, `FIREBASE_AUTH_EMULATOR_HOST`, `FIRESTORE_EMULATOR_HOST`.
`QR_MASTER_SECRET_V1` and `DIGITAL_ID_PEPPER_V1` are reserved for future features.

Then install the Flutter dependencies:

```bash
cd mobile_app
flutter pub get
```

## 8. How to run everything

Use one terminal per service and keep them open.
Run the commands from the project root `smart-campus/` unless it says otherwise.

### Terminal 1: Firebase Emulators

```bash
npm --prefix firebase run emulators
```

Starts Auth (`127.0.0.1:9099`), Firestore (`127.0.0.1:8080`) and the Emulator UI
at http://127.0.0.1:4000. Keep it open.

### Terminal 2: Backend

```bash
npm --prefix backend run dev
```

Starts the API at http://localhost:4001. Keep it open. In another terminal, check it:

```bash
curl -i http://127.0.0.1:4001/health
```

You should see `HTTP 200` and `{"status":"ok","project":"mon-compus","timezone":"Africa/Tunis"}`.

### Terminal 3: Seed demo data

```bash
npm --prefix backend run seed
```

Creates fictional demo accounts and data in the emulator.

> **Important:** the emulator does **not** save data. Every time you restart the
> emulator, run the seed again.

### Terminal 4: Admin dashboard

```bash
npm --prefix admin_web run dev
```

Open http://localhost:5173 and log in with a demo account.

### Terminal 5: Mobile app (Android emulator)

List the Android emulators and start one:

```bash
flutter emulators
flutter emulators --launch <emulator_id>
```

Wait for the Android home screen, then check that Flutter sees it:

```bash
flutter devices
```

Run the app from `mobile_app/`:

```bash
cd mobile_app
flutter run -d <device_id>
```

The first build is slow (5 to 15 minutes) because Gradle downloads many files.
Next builds are faster.

Notes:

- On the Android emulator, `10.0.2.2` means your computer. The app uses it to reach
  the backend (`http://10.0.2.2:4001/api`) and the Firebase emulators.
- Defaults are in `mobile_app/lib/core/config/app_config.dart`. They can be changed
  with `--dart-define` (`USE_EMULATOR`, `EMULATOR_HOST`, `API_BASE_URL`).
- In the `flutter run` terminal, do not press keys like `q` unless you want to quit the app.

## 9. Demo accounts

> Local emulator only. Fictional data. **Never use these in a real environment.**

Password for all accounts: `DemoPassword2026!`

| Role | Email |
|---|---|
| Admin | `admin@moncampus.local` |
| Professor | `prof.one@moncampus.local`, `prof.two@moncampus.local` |
| Student | `student.one@moncampus.local`, `student.two@moncampus.local`, `student.three@moncampus.local` |

Type the email carefully: `moncampus`, not `moncompus`. A typo gives the error
"There is no user record".

What to expect:

- **Dashboard:** log in as admin to manage users and the academic structure.
- **Mobile app:** log in as a student to see the timetable of the student's group.

## 10. Troubleshooting

**A port is already used or a service is not running.** Check the ports:

```bash
ss -ltn | grep -E ':(9099|8080|4000|4001|5173)\b'
```

`9099`, `8080`, `4000` are the Firebase emulators, `4001` is the backend, `5173` is the dashboard.

**"There is no user record" on login.** Either the email has a typo, or the emulator was
restarted and the seed data is gone. Run the seed again (Terminal 3).

**The Android emulator is not detected.** Run `flutter devices`. `flutter doctor` may warn
about several `adb` binaries; this can cause detection problems.

**Gradle / Android build errors.** The project already uses the new Android Gradle Plugin
style (see `mobile_app/android/app/build.gradle.kts`). Do not copy old tutorials that use
`kotlinOptions` or the `kotlin-android` plugin.

**`intl` version conflict.** `pubspec.yaml` uses `intl: ^0.20.3` because Flutter 3.50.1
requires it through `flutter_localizations`.

**Backend does not start.** Read the error in Terminal 2. It usually names the missing or
invalid environment variable.

## 11. Security notes

- No secrets in Git or in client code. Keep `.env` files local.
- The backend verifies roles, account status and ownership for sensitive actions.
- The Admin SDK bypasses Firestore Rules, so backend checks are required.
- `npm audit` shows vulnerability warnings. **Do not run `npm audit fix --force`.**
  It can change dependency versions and break the project. Discuss with the team first.
- Billing, Blaze plan, deployment, Cloud Functions and paid APIs are not used.

## 12. Roadmap

Planned features (not implemented yet):

- QR attendance (the professor starts a session, the QR code changes every 60 seconds,
  the server time is the reference). Limit to document: a screenshot can be reused
  inside the validity window of a code, so QR does not stop all cheating.
- Class cancellations and restore (the original timetable is never deleted).
- Messaging between students and professors.
- FAQ chatbot (no AI API, answers come from an admin-approved knowledge base).
- Official clubs and event requests with admin approval.
- Venue reservations (non-teaching venues only).
- Notifications with a local outbox.

## 13. Team

| Developer | Area |
|---|---|
| Developer 1 | Flutter mobile app |
| Developer 2 | Backend, Firebase, security, APIs |
| Developer 3 | React admin dashboard, QA |
