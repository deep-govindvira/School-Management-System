# VidyaSetu Frontend Guide

The frontend is built with **React 19**, **TypeScript 5.7**, **Vite 6**, **Bootstrap 5.3.9**, and **Bootstrap Icons 1.13.2**.

---

## 1. Styling & UI Conventions

- **Pure Bootstrap 5:** Uses Bootstrap 5 utility classes, layout grid, cards, tables, pills, modals, and `data-bs-theme="light" | "dark"` switching (persisted in `localStorage` under `sms_theme`).
- **Zero Custom CSS / Inline Styles:** There are no `.css` files or `style=` attributes anywhere under `frontend/src/`.
- **Hash Routing:** `AppRoutes.tsx` reads and updates `window.location.hash` across 20 `AppTab` views wrapped in `ProtectedRoute` (`requiredAnyRoles`).
- **Quick Navigation & Bell Alerts:** `Header.tsx` provides a live notification summary bell (`/api/v1/school/dashboard-summary`) and a keyboard command switcher (`Ctrl+K` / `Cmd+K`).
- **HTTP & Multipart Handling:** `services/api.ts` + `services/interceptors.ts` inject `Authorization: Bearer <idToken>` and `X-Tenant-Slug`, perform silent token refresh on `401`, and automatically skip `Content-Type: application/json` when sending `FormData` (for file uploads to `/api/v1/school/question-papers/generate`).

---

## 2. Feature Modules (`frontend/src/features/`) — 21 Modules

| Tab (`AppTab`) | Feature Directory | Who Can Access | Key Capabilities |
| :--- | :--- | :--- | :--- |
| `#dashboard` | `dashboard`, `auth` | All signed-in users | Role cards, school KPIs, profile editor, password change, quick links |
| `#platform` | `platform` | `SUPER_ADMIN` | Register/rename/suspend/delete schools, manage school admins |
| `#school_users` | `schoolUsers` | `SCHOOL_ADMIN` | Create/edit/enable/disable/delete users, assign roles, reset passwords |
| `#classes` | `classes` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Manage grades/sections and assign class teachers |
| `#enrollments` | `enrollments` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `PARENT`, `STUDENT` | Enroll students, link parents, bulk CSV import, printable ID slip |
| `#timetable` | `timetable` | Academic members | Weekly grid (`Mon`–`Sat`), conflict-checked slot editor, printable schedule |
| `#attendance` | `attendance` | Academic members | Daily class roll-call, bulk Mark All Present, CSV upload/download, student view |
| `#leaves` | `leaves` | Academic members | Parent/student leave submission, teacher/admin approve/reject workflow |
| `#exams` | `exams` | Academic members | Marks sheet grid, CSV marks import/export, grade calculation, printable Report Card |
| `#papers` | `papers` | Academic members | Upload `.png`/`.jpg`/`.webp`/`.pdf`/`.doc`/`.docx`/`.txt` for Gemini Q&As, teacher review/edit/approve/publish studio, printable paper + answer key, interactive auto-graded student quiz + teacher grading |
| `#assignments` | `assignments` | Academic members | Class homework board + **Draft Homework with AI** copilot + Markdown rendering |
| `#remarks` | `remarks` | Academic members | PTM & progress remarks + parent acknowledgement + **Draft with AI** copilot |
| `#fees` | `fees` | `ACCOUNTANT`, `SCHOOL_ADMIN`, `PRINCIPAL`, `PARENT`, `STUDENT` | INR fee ledger, bulk class billing from fee templates, payment recording, printable fee receipt |
| `#library` | `library` | All except `SUPER_ADMIN` | Book catalog, issue/return loans, overdue badges, **AI Search** semantic search |
| `#catalog` | `catalog` | All except `SUPER_ADMIN` | Subjects & standard INR fee templates |
| `#calendar` | `events` | All except `SUPER_ADMIN` | Academic calendar (`HOLIDAY`, `EXAM`, `EVENT`, `MEETING`) |
| `#notices` | `notices` | All except `SUPER_ADMIN` | Audience-scoped notice board (`ALL`, `STAFF`, `PARENTS_STUDENTS`) |
| `#tickets` | `tickets` | All except `SUPER_ADMIN` | Helpdesk ticket tracking + **Suggest Reply with AI** copilot for office staff |
| `#assistant` | `ai` | All except `SUPER_ADMIN` | VidyaSetu AI Assistant chat (`FormattedText` Markdown renderer) + Knowledge Base Manager (`Add Doc`, `Embed Pending Vectors`, `Re-embed All`) for admins/principals |
| `#audit` | `audit` | `SUPER_ADMIN`, `SCHOOL_ADMIN`, `PRINCIPAL` | Tenant-scoped activity & security log |

---

## 3. Shared Components & Utilities

- **`FormattedText.tsx` (`frontend/src/components/common/`):** Zero-dependency XSS-safe React Markdown renderer supporting headings, bold/italic, inline code, fenced code blocks, bulleted/numbered lists, blockquotes, horizontal rules, links, and Bootstrap tables — used across AI Assistant replies and homework descriptions.
- **`exportUtils.ts` (`frontend/src/utils/`):** CSV import/export (`parseCsvText`, `downloadCsv` with formula-injection escaping) and printable HTML helpers (`printFeeReceipt`, `printReportCard`, `printClassTimetable`, `printStudentIdSlip`, `printQuestionPaper`).
