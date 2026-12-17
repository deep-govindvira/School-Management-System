# Database Schema

VidyaSetu runs on **PostgreSQL 17** (`pgvector/pgvector:pg17`) managed by **Flyway** migrations (`backend/src/main/resources/db/migration/`).

## Migration History (`V1`–`V11`)

| Migration | Summary |
|---|---|
| `V1__roles_and_school_registration.sql` | Creates `tenants`, `roles`, `users`, `user_role_assignments`, RLS policies, admin-presence constraint trigger, and initial seed schools/users. |
| `V2__notices_and_classes.sql` | Creates `school_notices` and `school_classes` with RLS and seed classes/notices. |
| `V3__school_modules_and_audit.sql` | Creates `audit_logs`, `student_enrollments`, `class_timetable_slots`, `attendance_records`, `fee_bills`, `library_books`, `library_loans` with RLS. |
| `V4__exams_and_assignments.sql` | Creates `exam_marks` and `class_assignments` with RLS. |
| `V5__leave_requests_and_events.sql` | Creates `leave_requests` and `school_events` with RLS. |
| `V6__remarks_subjects_fee_templates.sql` | Creates `student_remarks`, `school_subjects`, and `fee_templates` with RLS. |
| `V7__support_tickets.sql` | Creates `support_tickets` with RLS. |
| `V8__ai_knowledge_chunks.sql` | *(Superseded by `V11`)* Previously added `ai_knowledge_chunks` for RAG. |
| `V9__question_papers.sql` | Creates `question_papers`, `question_paper_items`, `question_paper_submissions`, and `question_paper_submission_answers` with RLS. |
| `V10__seed_students_and_attendance.sql` | Seeds extra students, parent links, enrollments, and attendance records across Nalanda and Takshashila. |
| `V11__remove_ai_knowledge_chunks.sql` | Drops `ai_knowledge_chunks` (`DROP TABLE IF EXISTS ai_knowledge_chunks CASCADE`) after migrating AI lookup to live MCP tools. |

## Active Tables (`25` Total: `1` Platform Table + `24` RLS Tenant Tables)

All 24 tenant tables include `tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE` and enforce `ENABLE` + `FORCE ROW LEVEL SECURITY` scoped to `current_setting('app.current_tenant_id', true)::uuid`.

### 1. Platform & Identity (`V1`, `V3`)
- **`tenants`**: `id (PK)`, `slug (UNIQUE)`, `name`, `status`, `version`, `created_at`, `updated_at`.
- **`roles`**: `id (PK)`, `tenant_id (FK)`, `code`, `name`, `is_system` — unique `(tenant_id, code)`.
- **`users`**: `id (PK)`, `tenant_id (FK)`, `cognito_sub`, `email`, `full_name`, `phone`, `status`, `version`, `created_at`, `updated_at`.
- **`user_role_assignments`**: `id (PK)`, `tenant_id (FK)`, `user_id (FK -> users)`, `role_id (FK -> roles)`, `created_at`.
- **`audit_logs`**: `id (PK)`, `tenant_id (FK)`, `actor_email`, `action`, `entity_type`, `entity_id`, `details`, `created_at`.

### 2. Classes, Roster & Operations (`V2`, `V3`, `V5`, `V6`)
- **`school_classes`**: `id (PK)`, `tenant_id (FK)`, `grade_name`, `section_name`, `academic_year`, `class_teacher_id (FK -> users)`, `capacity`, `created_at`, `updated_at` — unique `(tenant_id, academic_year, grade_name, section_name)`.
- **`student_enrollments`**: `id (PK)`, `tenant_id (FK)`, `class_id (FK -> school_classes)`, `student_user_id (FK -> users)`, `parent_user_id (FK -> users)`, `roll_number`, `created_at`, `updated_at` — unique `(tenant_id, student_user_id)` and `(tenant_id, class_id, roll_number)`.
- **`class_timetable_slots`**: `id (PK)`, `tenant_id (FK)`, `class_id (FK)`, `day_of_week`, `period_no`, `start_time`, `end_time`, `subject_name`, `teacher_user_id (FK -> users)`, `room` — unique `(tenant_id, class_id, day_of_week, period_no)`.
- **`attendance_records`**: `id (PK)`, `tenant_id (FK)`, `class_id (FK)`, `enrollment_id (FK -> student_enrollments)`, `attendance_date`, `status`, `remarks`, `marked_by_user_id (FK -> users)`, `updated_at` — unique `(tenant_id, enrollment_id, attendance_date)`.
- **`leave_requests`**: `id (PK)`, `tenant_id (FK)`, `enrollment_id (FK -> student_enrollments)`, `submitted_by_user_id (FK -> users)`, `from_date`, `to_date`, `reason`, `status`, `review_note`, `reviewed_by_user_id (FK -> users)`, `reviewed_at`, `created_at`.
- **`school_notices`**: `id (PK)`, `tenant_id (FK)`, `author_user_id (FK -> users)`, `title`, `body`, `audience`, `created_at`, `updated_at`.
- **`school_events`**: `id (PK)`, `tenant_id (FK)`, `title`, `event_date`, `category`, `description`, `created_by_user_id (FK -> users)`, `created_at`.
- **`school_subjects`**: `id (PK)`, `tenant_id (FK)`, `code`, `name`, `created_at` — unique `(tenant_id, name)`.
- **`support_tickets`**: `id (PK)`, `tenant_id (FK)`, `created_by_user_id (FK -> users)`, `category`, `subject`, `description`, `status`, `resolution_note`, `resolved_by_user_id (FK -> users)`, `resolved_at`, `created_at`.

### 3. Academics, Exams & AI Question Papers (`V4`, `V6`, `V9`)
- **`exam_marks`**: `id (PK)`, `tenant_id (FK)`, `class_id (FK)`, `enrollment_id (FK)`, `exam_name`, `subject_name`, `marks_obtained`, `max_marks`, `remarks`, `entered_by_user_id (FK -> users)`, `created_at`, `updated_at` — unique `(tenant_id, enrollment_id, exam_name, subject_name)`.
- **`class_assignments`**: `id (PK)`, `tenant_id (FK)`, `class_id (FK)`, `subject_name`, `title`, `description`, `due_date`, `assigned_by_user_id (FK -> users)`, `created_at`.
- **`student_remarks`**: `id (PK)`, `tenant_id (FK)`, `enrollment_id (FK)`, `author_user_id (FK -> users)`, `category`, `note`, `acknowledged_at`, `acknowledged_by_user_id (FK -> users)`, `created_at`.
- **`question_papers`**: `id (PK)`, `tenant_id (FK)`, `class_id (FK)`, `created_by_user_id (FK -> users)`, `subject_name`, `title`, `instructions`, `source_file_name`, `source_mime_type`, `duration_minutes`, `total_marks`, `status`, `quiz_enabled`, `show_answers_to_students`, `published_at`, `created_at`, `updated_at`.
- **`question_paper_items`**: `id (PK)`, `tenant_id (FK)`, `paper_id (FK -> question_papers)`, `sort_order`, `question_type`, `difficulty`, `marks`, `question_text`, `options_json`, `answer_key`, `explanation`, `approved`, `created_at`, `updated_at`.
- **`question_paper_submissions`**: `id (PK)`, `tenant_id (FK)`, `paper_id (FK -> question_papers)`, `enrollment_id (FK)`, `student_user_id (FK -> users)`, `total_score`, `max_score`, `status`, `submitted_at`, `graded_at` — unique `(paper_id, enrollment_id)`.
- **`question_paper_submission_answers`**: `id (PK)`, `tenant_id (FK)`, `submission_id (FK -> question_paper_submissions)`, `item_id (FK -> question_paper_items)`, `student_answer`, `marks_awarded`, `is_correct`, `teacher_feedback` — unique `(submission_id, item_id)`.

### 4. Finance & Library (`V3`, `V6`)
- **`fee_templates`**: `id (PK)`, `tenant_id (FK)`, `title`, `amount_minor` (`> 0`), `created_at` — unique `(tenant_id, title)`.
- **`fee_bills`**: `id (PK)`, `tenant_id (FK)`, `enrollment_id (FK)`, `bill_no`, `title`, `amount_minor` (`> 0`), `due_date`, `status`, `paid_at`, `payment_ref`, `created_by_user_id (FK -> users)`, `created_at` — unique `(tenant_id, bill_no)`.
- **`library_books`**: `id (PK)`, `tenant_id (FK)`, `isbn`, `title`, `author`, `total_copies`, `available_copies`, `created_at` — unique `(tenant_id, isbn)`.
- **`library_loans`**: `id (PK)`, `tenant_id (FK)`, `book_id (FK -> library_books)`, `borrower_user_id (FK -> users)`, `issued_at`, `due_date`, `returned_at`, `status`, `issued_by_user_id (FK -> users)`.
