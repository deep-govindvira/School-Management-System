# VidyaSetu Database Schema & Flyway Migrations (`V1`–`V10`)

The database runs on **PostgreSQL 17 with `pgvector`** (`pgvector/pgvector:pg17`). Migrations execute as `sms_migrator`, while the Spring Boot application connects as `sms_app` (`NOBYPASSRLS`) so Row-Level Security cannot be bypassed at runtime.

---

## 1. Flyway Migration History

| Version | File | Summary |
| :--- | :--- | :--- |
| **V1** | `V1__roles_and_school_registration.sql` | Creates `sms_app` (`NOBYPASSRLS`), `tenants`, `roles`, `users`, `user_role_assignments`, RLS policies, `enforce_school_has_admin()` trigger, and seeds `platform`, `nalanda`, `takshashila` |
| **V2** | `V2__notices_and_classes.sql` | Creates `school_notices` (with audience scoping) and `school_classes` + RLS + seeds |
| **V3** | `V3__school_modules_and_audit.sql` | Creates `audit_logs`, `student_enrollments`, `class_timetable_slots`, `attendance_records`, `fee_bills`, `library_books`, `library_loans` + RLS + seeds |
| **V4** | `V4__exams_and_assignments.sql` | Creates `exam_marks` and `class_assignments` + RLS + seeds |
| **V5** | `V5__leave_requests_and_events.sql` | Creates `leave_requests` and `school_events` + RLS + seeds |
| **V6** | `V6__remarks_subjects_fee_templates.sql` | Creates `student_remarks`, `school_subjects`, and `fee_templates` + RLS + seeds |
| **V7** | `V7__support_tickets.sql` | Creates `support_tickets` + RLS + seeds |
| **V8** | `V8__ai_knowledge_chunks.sql` | Enables `vector` extension, creates `ai_knowledge_chunks` (`vector(768)` + HNSW cosine index + `uq_ai_chunks_source`) + RLS + seeded `nalanda` chunks |
| **V9** | `V9__question_papers.sql` | Creates `question_papers`, `question_paper_items`, `question_paper_submissions`, `question_paper_submission_answers` + RLS + 2 sample published papers & 1 graded submission |
| **V10** | `V10__seed_students_and_attendance.sql` | Seeds 7 additional students + enrollments across `nalanda` `Class IX - A` & `Class X - A`, 2 students in `takshashila` `Class IX - A`, and today's attendance records |

---

## 2. Table Inventory (1 Control-Plane + 22 RLS-Protected Tables)

Every table below except `tenants` has `ENABLE ROW LEVEL SECURITY`, `FORCE ROW LEVEL SECURITY`, and policy:
```sql
CREATE POLICY tenant_isolation ON <table>
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
```

| Migration | Table | Primary Purpose | Key Columns & Constraints |
| :--- | :--- | :--- | :--- |
| V1 | `tenants` | School & platform registry | `id`, `slug` (UNIQUE), `name`, `status` (`ACTIVE`/`SUSPENDED`), `version` |
| V1 | `roles` | Tenant-scoped role catalog | `id`, `tenant_id`, `code`, `name`, `is_system` |
| V1 | `users` | School & platform user directory | `id`, `tenant_id`, `cognito_sub`, `email`, `full_name`, `phone`, `status` |
| V1 | `user_role_assignments` | User-to-role mapping | `id`, `tenant_id`, `user_id`, `role_id` + active-admin trigger |
| V2 | `school_notices` | Announcements | `id`, `tenant_id`, `author_user_id`, `title`, `body`, `audience` (`ALL`/`STAFF`/`PARENTS_STUDENTS`) |
| V2 | `school_classes` | Grades, sections & class teachers | `id`, `tenant_id`, `academic_year`, `grade_name`, `section_name`, `class_teacher_id`, `capacity` |
| V3 | `audit_logs` | Security & domain activity trail | `id`, `tenant_id`, `actor_email`, `action`, `entity_type`, `entity_id`, `details`, `created_at` |
| V3 | `student_enrollments` | Student class & parent link | `id`, `tenant_id`, `class_id`, `student_user_id`, `parent_user_id`, `roll_number` |
| V3 | `class_timetable_slots` | Weekly timetable schedule | `id`, `tenant_id`, `class_id`, `day_of_week`, `period_no`, `start_time`, `end_time`, `subject_name`, `teacher_user_id`, `room` |
| V3 | `attendance_records` | Daily student attendance | `id`, `tenant_id`, `class_id`, `enrollment_id`, `attendance_date`, `status` (`PRESENT`/`ABSENT`/`LATE`/`EXCUSED`), `remarks` |
| V3 | `fee_bills` | INR student fee invoices | `id`, `tenant_id`, `enrollment_id`, `bill_no`, `title`, `amount_minor` (`BIGINT`), `due_date`, `status` (`PENDING`/`PAID`), `payment_ref` |
| V3 | `library_books` | School library book catalog | `id`, `tenant_id`, `isbn`, `title`, `author`, `total_copies`, `available_copies` |
| V3 | `library_loans` | Book issue/return ledger | `id`, `tenant_id`, `book_id`, `borrower_user_id`, `issued_at`, `due_date`, `returned_at`, `status` |
| V4 | `exam_marks` | Subject-wise examination marks | `id`, `tenant_id`, `class_id`, `enrollment_id`, `exam_name`, `subject_name`, `marks_obtained`, `max_marks`, `remarks` |
| V4 | `class_assignments` | Homework / assignments board | `id`, `tenant_id`, `class_id`, `subject_name`, `title`, `description`, `due_date`, `assigned_by_user_id` |
| V5 | `leave_requests` | Student leave workflows | `id`, `tenant_id`, `enrollment_id`, `submitted_by_user_id`, `from_date`, `to_date`, `reason`, `status`, `review_note`, `reviewed_by_user_id` |
| V5 | `school_events` | Academic calendar & holidays | `id`, `tenant_id`, `title`, `category`, `event_date`, `description`, `created_by_user_id` |
| V6 | `student_remarks` | PTM / student behavioral & progress notes | `id`, `tenant_id`, `enrollment_id`, `author_user_id`, `category`, `note`, `acknowledged_at`, `acknowledged_by_user_id` |
| V6 | `school_subjects` | Reusable school subject catalog | `id`, `tenant_id`, `code`, `name` |
| V6 | `fee_templates` | Standard fee heads & INR amounts | `id`, `tenant_id`, `title`, `amount_minor` |
| V7 | `support_tickets` | Parent/student helpdesk tickets | `id`, `tenant_id`, `created_by_user_id`, `category`, `subject`, `description`, `status`, `resolution_note` |
| V8 | `ai_knowledge_chunks` | RAG document chunks + embeddings | `id`, `tenant_id`, `source_type`, `source_id`, `class_id`, `title`, `content`, `embedding` (`vector(768)` + HNSW) |
| V9 | `question_papers` | AI/manual exam papers & quizzes | `id`, `tenant_id`, `class_id`, `subject_name`, `title`, `source_file_name`, `duration_minutes`, `total_marks`, `status`, `quiz_enabled`, `show_answers_to_students` |
| V9 | `question_paper_items` | Paper Q&As & approval status | `id`, `tenant_id`, `paper_id`, `sort_order`, `question_type`, `difficulty`, `marks`, `question_text`, `options_json`, `answer_key`, `explanation`, `approved` |
| V9 | `question_paper_submissions` | Student interactive quiz attempts | `id`, `tenant_id`, `paper_id`, `enrollment_id`, `student_user_id`, `total_score`, `max_score`, `status`, `submitted_at`, `graded_at` |
| V9 | `question_paper_submission_answers` | Per-question student answers & marks | `id`, `tenant_id`, `submission_id`, `item_id`, `student_answer`, `marks_awarded`, `is_correct`, `teacher_feedback` |

---

## 3. Entity Relationship Diagram (Core & AI/Paper Extensions)

```mermaid
erDiagram
    tenants ||--o{ users : "contains"
    tenants ||--o{ school_classes : "contains"
    tenants ||--o{ ai_knowledge_chunks : "isolates"
    tenants ||--o{ question_papers : "isolates"

    school_classes ||--o{ student_enrollments : "has"
    users ||--o{ student_enrollments : "enrolls/links"

    question_papers ||--o{ question_paper_items : "contains"
    question_papers ||--o{ question_paper_submissions : "receives"
    student_enrollments ||--o{ question_paper_submissions : "submits"
    question_paper_submissions ||--o{ question_paper_submission_answers : "records"
    question_paper_items ||--o{ question_paper_submission_answers : "answers"
```
