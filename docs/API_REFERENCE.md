# API & MCP Reference

All authenticated endpoints require `Authorization: Bearer <idToken>`. School-scoped endpoints also resolve tenant context from `custom:tenant_id` in the JWT and validate `X-Tenant-Slug` when provided.

## Public & Auth Endpoints

| Method | Path | Access | Notes |
|---|---|---|---|
| `GET` | `/actuator/health/**`, `/actuator/info` | Public | Spring Boot health probes & metadata |
| `POST` | `/api/v1/auth/login` | Public | Authenticate via Cognito / Floci; returns tokens & tenant info |
| `POST` | `/api/v1/auth/refresh` | Public | Refresh Cognito ID/access tokens |
| `GET` | `/api/v1/tenants/resolve` | Public | Resolve school metadata by slug/domain |
| `GET` | `/api/v1/tenants/public` | Public | List active schools for sign-in selector |

## Identity & Profile (`/api/v1`)

| Method | Path | Access | Notes |
|---|---|---|---|
| `GET` | `/api/v1/me` | Authenticated | Current user profile, roles, tenant, all system roles |
| `PUT` | `/api/v1/me` | Authenticated | Update own full name / phone |
| `PUT` | `/api/v1/me/password` | Authenticated | Change own password in Cognito |
| `GET` | `/api/v1/roles` | Authenticated | List tenant roles |

## Super Admin Platform (`/api/v1/platform`)

| Method | Path | Roles | Notes |
|---|---|---|---|
| `GET` | `/api/v1/platform/schools` | `SUPER_ADMIN` | List all registered schools |
| `POST` | `/api/v1/platform/schools` | `SUPER_ADMIN` | Register a new school + initial admin |
| `PUT` | `/api/v1/platform/schools/{tenantId}` | `SUPER_ADMIN` | Update school name/slug |
| `DELETE` | `/api/v1/platform/schools/{tenantId}` | `SUPER_ADMIN` | Delete school |
| `PUT` | `/api/v1/platform/schools/{tenantId}/status` | `SUPER_ADMIN` | Activate / suspend school |
| `POST` | `/api/v1/platform/schools/{tenantId}/admins` | `SUPER_ADMIN` | Provision additional school admin |
| `DELETE` | `/api/v1/platform/schools/{tenantId}/admins/{userId}` | `SUPER_ADMIN` | Remove school admin |
| `PUT` | `/api/v1/platform/schools/{tenantId}/admins/{userId}/status` | `SUPER_ADMIN` | Toggle admin status |
| `PUT` | `/api/v1/platform/schools/{tenantId}/admins/{userId}/password` | `SUPER_ADMIN` | Reset admin password |

## School Operations (`/api/v1/school/*` & `/api/v1/audit-logs`)

### Users, Dashboard & Audit
| Method | Path | Roles | Notes |
|---|---|---|---|
| `GET` | `/api/v1/school/dashboard-summary` | `!SUPER_ADMIN` | Role-scoped dashboard KPIs |
| `GET` | `/api/v1/audit-logs` | `SUPER_ADMIN`, `SCHOOL_ADMIN`, `PRINCIPAL` | Recent audit log entries |
| `GET` | `/api/v1/school/users` | `SCHOOL_ADMIN` | List users in current school |
| `POST` | `/api/v1/school/users` | `SCHOOL_ADMIN` | Create Cognito + DB user with role |
| `PUT` | `/api/v1/school/users/{userId}` | `SCHOOL_ADMIN` | Update user details/roles |
| `PUT` | `/api/v1/school/users/{userId}/password` | `SCHOOL_ADMIN` | Reset user password |
| `PUT` | `/api/v1/school/users/{userId}/status` | `SCHOOL_ADMIN` | Activate / deactivate user |
| `DELETE` | `/api/v1/school/users/{userId}` | `SCHOOL_ADMIN` | Delete user |

### Classes, Enrollments, Timetable & Catalog
| Method | Path | Roles | Notes |
|---|---|---|---|
| `GET` | `/api/v1/school/classes` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | List classes |
| `POST/PUT/DELETE` | `/api/v1/school/classes`, `/{classId}` | `SCHOOL_ADMIN`, `PRINCIPAL` | Create/update/delete classes |
| `GET` | `/api/v1/school/enrollments` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `PARENT`, `STUDENT` | List visible enrollments |
| `POST/PUT/DELETE` | `/api/v1/school/enrollments`, `/bulk`, `/{id}` | `SCHOOL_ADMIN`, `PRINCIPAL` | Manage student enrollments & parent links |
| `GET` | `/api/v1/school/timetable` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `PARENT`, `STUDENT` | Weekly class timetable |
| `GET` | `/api/v1/school/timetable/my-schedule` | `TEACHER` | Teacher's assigned schedule |
| `POST/DELETE` | `/api/v1/school/timetable`, `/{slotId}` | `SCHOOL_ADMIN`, `PRINCIPAL` | Manage timetable slots |
| `GET` | `/api/v1/school/catalog` | `!SUPER_ADMIN` | Subjects & INR fee templates |
| `POST/DELETE` | `/api/v1/school/catalog/subjects`, `/{subjectId}` | `SCHOOL_ADMIN`, `PRINCIPAL` | Manage subjects |
| `POST/DELETE` | `/api/v1/school/catalog/fee-templates`, `/{templateId}` | `ACCOUNTANT`, `SCHOOL_ADMIN`, `PRINCIPAL` | Manage INR fee templates |

### Attendance, Leaves, Exams, Homework & Remarks
| Method | Path | Roles | Notes |
|---|---|---|---|
| `GET/PUT` | `/api/v1/school/attendance/session` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Load or save daily class attendance |
| `GET` | `/api/v1/school/attendance/my` | `STUDENT`, `PARENT` | Student/child attendance summary & records |
| `GET` | `/api/v1/school/leaves` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `PARENT`, `STUDENT` | Visible leave requests |
| `POST` | `/api/v1/school/leaves` | `PARENT`, `STUDENT` | Submit leave request |
| `PUT` | `/api/v1/school/leaves/{leaveId}/review` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Approve/reject leave request |
| `DELETE` | `/api/v1/school/leaves/{leaveId}` | `SCHOOL_ADMIN`, `PRINCIPAL`, `PARENT`, `STUDENT` | Delete leave request |
| `GET/PUT/DELETE` | `/api/v1/school/exams/sheet`, `/{markId}` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Enter/update/delete exam marks |
| `GET` | `/api/v1/school/exams/report-card` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `PARENT`, `STUDENT` | Report cards & CBSE grades |
| `GET` | `/api/v1/school/assignments` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `PARENT`, `STUDENT` | Homework assignments |
| `POST/DELETE` | `/api/v1/school/assignments`, `/{assignmentId}` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Create/delete assignments |
| `GET` | `/api/v1/school/remarks` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `PARENT`, `STUDENT` | Student PTM remarks |
| `POST/DELETE` | `/api/v1/school/remarks`, `/{remarkId}` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Add/delete remark |
| `PUT` | `/api/v1/school/remarks/{remarkId}/acknowledge` | `PARENT` | Parent acknowledgment |

### AI Question Papers & Quizzes (`/api/v1/school/question-papers`)
| Method | Path | Roles | Notes |
|---|---|---|---|
| `GET` | `/api/v1/school/question-papers` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `PARENT`, `STUDENT` | List papers (`DRAFT`/`PUBLISHED` for staff; `PUBLISHED` for students/parents) |
| `GET` | `/api/v1/school/question-papers/{paperId}` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `PARENT`, `STUDENT` | Paper details & questions |
| `POST` | `/api/v1/school/question-papers/generate` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Multipart upload (image, PDF, `.doc`/`.docx`, text) -> Gemini JSON question generation |
| `POST/PUT/DELETE` | `/api/v1/school/question-papers`, `/{paperId}` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Create/edit/delete paper |
| `POST` | `/api/v1/school/question-papers/{paperId}/publish` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Publish approved paper to students |
| `POST/PUT/DELETE` | `/api/v1/school/question-papers/{paperId}/items`, `/{itemId}`, `/approve-all` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Add/edit/approve/remove questions |
| `POST` | `/api/v1/school/question-papers/{paperId}/submit` | `STUDENT` | Submit interactive quiz answers (auto-grades objective items) |
| `GET` | `/api/v1/school/question-papers/{paperId}/submissions` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | View student submissions |
| `PUT` | `/api/v1/school/question-papers/submissions/{submissionId}/grade` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Grade subjective answers & feedback |

### Fees, Library, Notices, Events & Tickets
| Method | Path | Roles | Notes |
|---|---|---|---|
| `GET` | `/api/v1/school/fees` | `ACCOUNTANT`, `PRINCIPAL`, `SCHOOL_ADMIN`, `PARENT`, `STUDENT` | Visible fee bills & totals |
| `POST/DELETE` | `/api/v1/school/fees`, `/bulk-class`, `/{billId}` | `ACCOUNTANT`, `PRINCIPAL`, `SCHOOL_ADMIN` | Create single/bulk bills or delete |
| `PUT` | `/api/v1/school/fees/{billId}/pay` | `ACCOUNTANT`, `PRINCIPAL`, `SCHOOL_ADMIN`, `PARENT`, `STUDENT` | Record payment |
| `GET` | `/api/v1/school/library` | `!SUPER_ADMIN` | Library books & scoped loans |
| `POST/PUT/DELETE` | `/api/v1/school/library/books`, `/{bookId}` | `LIBRARIAN`, `SCHOOL_ADMIN`, `PRINCIPAL` | Manage books |
| `POST/PUT` | `/api/v1/school/library/loans`, `/{loanId}/return` | `LIBRARIAN`, `SCHOOL_ADMIN`, `PRINCIPAL` | Issue & return books |
| `GET` | `/api/v1/school/notices` | `!SUPER_ADMIN` | List visible notices |
| `POST/PUT/DELETE` | `/api/v1/school/notices`, `/{noticeId}` | `PRINCIPAL`, `SCHOOL_ADMIN` | Manage notices |
| `GET` | `/api/v1/school/events` | `!SUPER_ADMIN` | List academic calendar events |
| `POST/DELETE` | `/api/v1/school/events`, `/{eventId}` | `SCHOOL_ADMIN`, `PRINCIPAL` | Manage calendar events |
| `GET/POST/DELETE` | `/api/v1/school/tickets`, `/{ticketId}` | `!SUPER_ADMIN` | View own (or all for admin/principal), create, delete tickets |
| `PUT` | `/api/v1/school/tickets/{ticketId}/status` | `SCHOOL_ADMIN`, `PRINCIPAL` | Resolve/update ticket status |

## AI Assistant (`/api/v1/ai`)

| Method | Path | Roles | Notes |
|---|---|---|---|
| `GET` | `/api/v1/ai/status` | `!SUPER_ADMIN` | Gemini configuration status & active model |
| `POST` | `/api/v1/ai/ask` | `!SUPER_ADMIN` | School-scoped Q&A powered by Gemini + MCP (`/mcp`) |
| `POST` | `/api/v1/ai/draft-remark` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Draft PTM remark from student attendance & marks |
| `POST` | `/api/v1/ai/draft-assignment` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER` | Draft structured homework title & exercises |
| `POST` | `/api/v1/ai/draft-ticket-reply` | `SCHOOL_ADMIN`, `PRINCIPAL` | Draft helpdesk ticket response |

## Stateless Streamable HTTP MCP Endpoint (`/mcp`)

Served by `HttpServletStatelessServerTransport` + `McpStatelessSyncServer` (`io.modelcontextprotocol.sdk:mcp:2.2.1`) and protected by Cognito JWT + `TenantContextFilter`:

| MCP Tool | Allowed Roles | Description |
|---|---|---|
| `get_school_overview_kpis` | All school roles (`!SUPER_ADMIN`) | Role-scoped dashboard KPIs |
| `get_notices` | All school roles (`!SUPER_ADMIN`) | School notices (up to 20) |
| `get_calendar_events` | All school roles (`!SUPER_ADMIN`) | Academic calendar events (up to 25) |
| `get_library_catalog` | All school roles (`!SUPER_ADMIN`) | Library book catalog (up to 40) |
| `get_subjects_and_fee_heads` | All school roles (`!SUPER_ADMIN`) | Subjects & INR fee templates |
| `get_open_tickets` | All school roles (`!SUPER_ADMIN`) | Visible helpdesk tickets (up to 10) |
| `get_fee_ledger` | `ACCOUNTANT`, `SCHOOL_ADMIN`, `PRINCIPAL`, `PARENT`, `STUDENT` | Fee totals in INR & visible bills (up to 15) |
| `get_report_cards` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `PARENT`, `STUDENT` | Visible exam summaries & marks (up to 25) |
| `get_timetable` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `PARENT`, `STUDENT` | Weekly timetable slots |
| `get_homework_assignments` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `PARENT`, `STUDENT` | Class homework (up to 25) |
| `get_question_papers` | `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `PARENT`, `STUDENT` | Question papers/quizzes (up to 20) |
| `get_attendance_summary` | `PARENT`, `STUDENT` | Student/child attendance summary & records |
