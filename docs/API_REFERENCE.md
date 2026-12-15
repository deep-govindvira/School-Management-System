# VidyaSetu REST API Reference

All protected endpoints require a valid Cognito `Authorization: Bearer <idToken>` header and, when applicable, `X-Tenant-Slug: <tenantSlug>`. Error responses follow RFC 9457 (`ProblemDetail`) via `GlobalExceptionHandler`.

---

## 1. Public & Identity Endpoints (`IdentityController`, `PlatformController`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/actuator/health`, `/actuator/info` | Public | Spring Boot Actuator liveness/readiness & app info |
| `GET` | `/api/v1/tenants/resolve?slug=` | Public | Resolve active tenant slug & display name |
| `GET` | `/api/v1/tenants/public` | Public | List active tenants for workspace selector |
| `POST` | `/api/v1/auth/login` | Public | Authenticate against Cognito (`tenantSlug`, `email`, `password`) |
| `POST` | `/api/v1/auth/refresh` | Public | Refresh Cognito ID token |
| `GET` | `/api/v1/me` | Authenticated | Current user profile, roles, and tenant metadata |
| `PUT` | `/api/v1/me` | Authenticated | Update own full name and phone (`PostgreSQL`) |
| `PUT` | `/api/v1/me/password` | Authenticated | Change own password (`Cognito`) |
| `GET` | `/api/v1/roles` | Authenticated | List roles in current tenant |

---

## 2. Platform Administration (`PlatformController` — `/api/v1/platform`)

All endpoints require `@PreAuthorize("hasRole('SUPER_ADMIN')")`.

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/platform/schools` | List all registered schools and admins |
| `POST` | `/api/v1/platform/schools` | Register a new school tenant + seed 7 default roles + provision initial `SCHOOL_ADMIN` |
| `PUT` | `/api/v1/platform/schools/{tenantId}` | Rename school |
| `PUT` | `/api/v1/platform/schools/{tenantId}/status` | Toggle school status (`ACTIVE` / `SUSPENDED`) |
| `DELETE` | `/api/v1/platform/schools/{tenantId}` | Delete school and cascading data |
| `POST` | `/api/v1/platform/schools/{tenantId}/admins` | Add `SCHOOL_ADMIN` to a school |
| `PUT` | `/api/v1/platform/schools/{tenantId}/admins/{userId}/status` | Enable/disable school admin |
| `PUT` | `/api/v1/platform/schools/{tenantId}/admins/{userId}/password` | Reset school admin password in Cognito |
| `DELETE` | `/api/v1/platform/schools/{tenantId}/admins/{userId}` | Remove school admin (DB trigger blocks removing last active admin) |

---

## 3. School Users & Classes (`SchoolUserController`, `SchoolClassController`, `SchoolDashboardController`)

| Method | Endpoint | Roles Allowed | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/school/dashboard-summary` | `!SUPER_ADMIN` | Role-scoped KPIs (attendance %, fees, leaves, library loans, events, assignments) |
| `GET` | `/api/v1/school/users` | `SCHOOL_ADMIN` | List school users and assigned roles |
| `POST` | `/api/v1/school/users` | `SCHOOL_ADMIN` | Create user in Cognito + PostgreSQL with role(s) |
| `PUT` | `/api/v1/school/users/{userId}` | `SCHOOL_ADMIN` | Update user profile and roles |
| `PUT` | `/api/v1/school/users/{userId}/password` | `SCHOOL_ADMIN` | Reset user password |
| `PUT` | `/api/v1/school/users/{userId}/status` | `SCHOOL_ADMIN` | Toggle user `ACTIVE`/`DISABLED` |
| `DELETE` | `/api/v1/school/users/{userId}` | `SCHOOL_ADMIN` | Delete user (cannot delete last active admin) |
| `GET` | `/api/v1/school/classes` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | List classes and assigned class teachers |
| `POST` | `/api/v1/school/classes` | `SCHOOL_ADMIN`, `PRINCIPAL` | Create class/section |
| `PUT` | `/api/v1/school/classes/{classId}` | `SCHOOL_ADMIN`, `PRINCIPAL` | Update class details / assign class teacher |
| `DELETE` | `/api/v1/school/classes/{classId}` | `SCHOOL_ADMIN`, `PRINCIPAL` | Delete class |

---

## 4. Enrollments, Timetable, Attendance & Leaves

| Controller | Method & Path | Roles Allowed | Notes |
| :--- | :--- | :--- | :--- |
| **Enrollments** | `GET /api/v1/school/enrollments` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `PARENT`, `STUDENT` | Lists student enrollments, roll numbers, and linked parents |
| | `POST /api/v1/school/enrollments` | `SCHOOL_ADMIN`, `PRINCIPAL` | Enroll a student in a class + link parent |
| | `POST /api/v1/school/enrollments/bulk` | `SCHOOL_ADMIN`, `PRINCIPAL` | Bulk CSV student enrollment import (`createUsers` + auto-enroll) |
| | `PUT /api/v1/school/enrollments/{id}` | `SCHOOL_ADMIN`, `PRINCIPAL` | Update class, roll number, or parent link |
| | `DELETE /api/v1/school/enrollments/{id}` | `SCHOOL_ADMIN`, `PRINCIPAL` | Remove enrollment |
| **Timetable** | `GET /api/v1/school/timetable?classId=` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `PARENT`, `STUDENT` | Weekly slots (`MONDAY`–`SATURDAY`) |
| | `GET /api/v1/school/timetable/my-schedule` | `TEACHER` | Periods assigned to current teacher |
| | `POST /api/v1/school/timetable` | `SCHOOL_ADMIN`, `PRINCIPAL` | Create slot with teacher/room conflict detection |
| | `DELETE /api/v1/school/timetable/{slotId}` | `SCHOOL_ADMIN`, `PRINCIPAL` | Delete slot |
| **Attendance** | `GET /api/v1/school/attendance/session?classId=&date=` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Class attendance sheet for a date |
| | `PUT /api/v1/school/attendance/session` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Save attendance statuses (`PRESENT`, `ABSENT`, `LATE`, `EXCUSED`) |
| | `GET /api/v1/school/attendance/my` | `STUDENT`, `PARENT` | Student/child attendance summary & records |
| **Leaves** | `GET /api/v1/school/leaves` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `PARENT`, `STUDENT` | List leave requests (role-scoped) |
| | `POST /api/v1/school/leaves` | `PARENT`, `STUDENT` | Submit leave request |
| | `PUT /api/v1/school/leaves/{leaveId}/review` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Approve or reject leave request |
| | `DELETE /api/v1/school/leaves/{leaveId}` | `SCHOOL_ADMIN`, `PRINCIPAL`, `PARENT`, `STUDENT` | Delete leave request |

---

## 5. Exams, Question Papers & Quizzes, Assignments, Remarks

| Controller | Method & Path | Roles Allowed | Notes |
| :--- | :--- | :--- | :--- |
| **Exams** | `GET /api/v1/school/exams/sheet?classId=&examName=&subjectName=` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Load marks entry grid |
| | `PUT /api/v1/school/exams/sheet` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Upsert student exam marks |
| | `GET /api/v1/school/exams/report-card` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `PARENT`, `STUDENT` | Aggregated student grades & percentages |
| | `DELETE /api/v1/school/exams/{markId}` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Delete exam mark |
| **Question Papers** | `GET /api/v1/school/question-papers?classId=` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `PARENT`, `STUDENT` | Staff sees all papers; students/parents see `PUBLISHED` class papers + own attempt score |
| | `GET /api/v1/school/question-papers/{paperId}` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `PARENT`, `STUDENT` | Strips `answerKey`/`explanation` for students unless `showAnswersToStudents = true` |
| | `POST /api/v1/school/question-papers/generate` (`multipart/form-data`) | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Upload `.png`/`.jpg`/`.webp`/`.gif`/`.pdf`/`.doc`/`.docx`/`.txt`/`.md`/`.csv`; Gemini creates `DRAFT` Q&As (`AiRateLimiter`) |
| | `POST /api/v1/school/question-papers` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Create blank `DRAFT` paper manually |
| | `PUT /api/v1/school/question-papers/{paperId}` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Update title, duration, instructions, `quizEnabled`, `showAnswersToStudents` |
| | `POST /api/v1/school/question-papers/{paperId}/publish?publish=` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Publish (requires `>= 1` approved question) or revert to `DRAFT`; syncs RAG chunk |
| | `DELETE /api/v1/school/question-papers/{paperId}` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Delete paper, questions, and submissions |
| | `POST /api/v1/school/question-papers/{paperId}/items` & `PUT .../items/{itemId}` & `DELETE .../items/{itemId}` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Add, modify, approve/unapprove, or remove individual Q&As |
| | `POST /api/v1/school/question-papers/{paperId}/approve-all?approved=` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Bulk approve or unapprove questions |
| | `POST /api/v1/school/question-papers/{paperId}/submit` | `STUDENT` | Submit quiz answers; auto-grades objective items + AI pre-checks subjective items |
| | `GET /api/v1/school/question-papers/{paperId}/submissions` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | List student quiz submissions |
| | `PUT /api/v1/school/question-papers/submissions/{submissionId}/grade` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Finalize/override marks & feedback (`REVIEWED`) |
| **Assignments** | `GET /api/v1/school/assignments` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `PARENT`, `STUDENT` | List homework board (auto-indexed for RAG) |
| | `POST /api/v1/school/assignments` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Create homework |
| | `DELETE /api/v1/school/assignments/{assignmentId}` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Delete homework |
| **Remarks** | `GET /api/v1/school/remarks` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `PARENT`, `STUDENT` | List student/PTM remarks |
| | `POST /api/v1/school/remarks` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Create remark |
| | `PUT /api/v1/school/remarks/{remarkId}/acknowledge` | `PARENT` | Acknowledge remark |
| | `DELETE /api/v1/school/remarks/{remarkId}` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Delete remark |

---

## 6. Fees, Library, Catalog, Calendar, Notices, Tickets & Audit

| Controller | Method & Path | Roles Allowed | Notes |
| :--- | :--- | :--- | :--- |
| **Fees** | `GET /api/v1/school/fees` | `ACCOUNTANT`, `PRINCIPAL`, `SCHOOL_ADMIN`, `PARENT`, `STUDENT` | Fee ledger in INR (paise minor units) |
| | `POST /api/v1/school/fees` & `POST .../bulk-class` | `ACCOUNTANT`, `PRINCIPAL`, `SCHOOL_ADMIN` | Single or bulk-class bill creation |
| | `PUT /api/v1/school/fees/{billId}/pay` | `ACCOUNTANT`, `PRINCIPAL`, `SCHOOL_ADMIN`, `PARENT`, `STUDENT` | Record payment |
| | `DELETE /api/v1/school/fees/{billId}` | `ACCOUNTANT`, `PRINCIPAL`, `SCHOOL_ADMIN` | Delete fee bill |
| **Library** | `GET /api/v1/school/library` | `!SUPER_ADMIN` | Books & active/returned loans |
| | `POST /api/v1/school/library/books`, `PUT .../books/{bookId}`, `DELETE .../books/{bookId}` | `LIBRARIAN`, `SCHOOL_ADMIN`, `PRINCIPAL` | Manage catalog (auto-synced to RAG) |
| | `POST /api/v1/school/library/loans`, `PUT .../loans/{loanId}/return` | `LIBRARIAN`, `SCHOOL_ADMIN`, `PRINCIPAL` | Issue & return books |
| **Catalog** | `GET /api/v1/school/catalog` | `!SUPER_ADMIN` | Subjects & standard fee templates |
| | `POST/DELETE /api/v1/school/catalog/subjects/**` | `SCHOOL_ADMIN`, `PRINCIPAL` | Manage school subjects |
| | `POST/DELETE /api/v1/school/catalog/fee-templates/**` | `ACCOUNTANT`, `SCHOOL_ADMIN`, `PRINCIPAL` | Manage fee templates (auto-synced to RAG) |
| **Events** | `GET /api/v1/school/events` | `!SUPER_ADMIN` | School calendar events (auto-synced to RAG) |
| | `POST/DELETE /api/v1/school/events/**` | `SCHOOL_ADMIN`, `PRINCIPAL` | Create/delete calendar events |
| **Notices** | `GET /api/v1/school/notices` | `!SUPER_ADMIN` | Audience-filtered notices (`ALL`, `STAFF`, `PARENTS_STUDENTS`) |
| | `POST/PUT/DELETE /api/v1/school/notices/**` | `PRINCIPAL`, `SCHOOL_ADMIN` | Publish, edit, or delete notices (auto-synced to RAG) |
| **Tickets** | `GET`, `POST`, `DELETE /api/v1/school/tickets/**` | `!SUPER_ADMIN` | School helpdesk tickets |
| | `PUT /api/v1/school/tickets/{ticketId}/status` | `SCHOOL_ADMIN`, `PRINCIPAL` | Update ticket status (`OPEN`/`IN_PROGRESS`/`RESOLVED`) & office note |
| **Audit** | `GET /api/v1/audit-logs` | `SUPER_ADMIN`, `SCHOOL_ADMIN`, `PRINCIPAL` | Tenant-scoped activity & audit history |

---

## 7. AI Assistant & Knowledge Base (`AiController` — `/api/v1/ai`)

`POST /ask`, `/draft-remark`, `/draft-assignment`, and `/draft-ticket-reply` are protected by `AiRateLimiter` (`30` req/hr/user by default) and return HTTP `503` if `GEMINI_API_KEY` is missing or quota is exceeded.

| Method | Endpoint | Roles Allowed | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/ai/ask` | `!SUPER_ADMIN` | Multi-turn RAG + role-scoped live tool Q&A; returns `{ answer }` |
| `POST` | `/api/v1/ai/draft-remark` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Drafts student PTM/progress remark from attendance & exam marks |
| `POST` | `/api/v1/ai/draft-assignment` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Drafts homework title and structured exercises |
| `POST` | `/api/v1/ai/draft-ticket-reply` | `SCHOOL_ADMIN`, `PRINCIPAL` | Drafts polite helpdesk response grounded in school RAG knowledge |
| `GET` | `/api/v1/ai/knowledge` | `!SUPER_ADMIN` | Gemini status + embedding stats (chunk list returned only to `SCHOOL_ADMIN`/`PRINCIPAL`) |
| `POST` | `/api/v1/ai/knowledge` | `SCHOOL_ADMIN`, `PRINCIPAL` | Add custom policy/FAQ document (`CUSTOM_DOC`) |
| `DELETE` | `/api/v1/ai/knowledge/{chunkId}` | `SCHOOL_ADMIN`, `PRINCIPAL` | Delete knowledge chunk |
| `POST` | `/api/v1/ai/knowledge/reindex` | `SCHOOL_ADMIN`, `PRINCIPAL` | Generate/refresh `768d` Gemini embeddings (`?forceAll=true` optional) |
| `GET` | `/api/v1/ai/library-search?q=` | `!SUPER_ADMIN` | Semantic + keyword library book ID ranking |
