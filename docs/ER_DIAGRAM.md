# VidyaSetu — Complete Entity-Relationship (ER) Diagram (23 Tables)

All **22 tenant-scoped tables** reference `tenants(id) ON DELETE CASCADE` via `tenant_id` and enforce PostgreSQL **Row-Level Security (`FORCE ROW LEVEL SECURITY`)** using `app.current_tenant_id` under runtime role `sms_app` (`NOBYPASSRLS`).

---

## 1. Full System ER Diagram (All 23 Tables)

```mermaid
erDiagram
    tenants {
        UUID id PK
        VARCHAR slug UK
        VARCHAR name
        VARCHAR status
        BIGINT version
    }

    roles {
        UUID id PK
        UUID tenant_id FK
        VARCHAR code UK
        VARCHAR name
        BOOLEAN is_system
    }

    users {
        UUID id PK
        UUID tenant_id FK
        VARCHAR cognito_sub UK
        VARCHAR email UK
        VARCHAR full_name
        VARCHAR phone
        VARCHAR status
    }

    user_role_assignments {
        UUID id PK
        UUID tenant_id FK
        UUID user_id FK
        UUID role_id FK
    }

    school_classes {
        UUID id PK
        UUID tenant_id FK
        VARCHAR academic_year
        VARCHAR grade_name
        VARCHAR section_name
        UUID class_teacher_id FK
        INTEGER capacity
    }

    student_enrollments {
        UUID id PK
        UUID tenant_id FK
        UUID class_id FK
        UUID student_user_id FK
        UUID parent_user_id FK
        VARCHAR roll_number
    }

    class_timetable_slots {
        UUID id PK
        UUID tenant_id FK
        UUID class_id FK
        VARCHAR day_of_week
        INTEGER period_no
        VARCHAR start_time
        VARCHAR end_time
        VARCHAR subject_name
        UUID teacher_user_id FK
        VARCHAR room
    }

    attendance_records {
        UUID id PK
        UUID tenant_id FK
        UUID class_id FK
        UUID enrollment_id FK
        DATE attendance_date
        VARCHAR status
        UUID marked_by_user_id FK
    }

    exam_marks {
        UUID id PK
        UUID tenant_id FK
        UUID class_id FK
        UUID enrollment_id FK
        VARCHAR exam_name
        VARCHAR subject_name
        NUMERIC marks_obtained
        NUMERIC max_marks
        UUID entered_by_user_id FK
    }

    class_assignments {
        UUID id PK
        UUID tenant_id FK
        UUID class_id FK
        VARCHAR subject_name
        VARCHAR title
        TEXT description
        DATE due_date
        UUID assigned_by_user_id FK
    }

    leave_requests {
        UUID id PK
        UUID tenant_id FK
        UUID enrollment_id FK
        UUID submitted_by_user_id FK
        DATE from_date
        DATE to_date
        VARCHAR status
        UUID reviewed_by_user_id FK
    }

    student_remarks {
        UUID id PK
        UUID tenant_id FK
        UUID enrollment_id FK
        UUID author_user_id FK
        VARCHAR category
        TEXT note
        UUID acknowledged_by_user_id FK
    }

    fee_bills {
        UUID id PK
        UUID tenant_id FK
        UUID enrollment_id FK
        VARCHAR bill_no UK
        VARCHAR title
        BIGINT amount_minor
        DATE due_date
        VARCHAR status
        UUID created_by_user_id FK
    }

    fee_templates {
        UUID id PK
        UUID tenant_id FK
        VARCHAR title UK
        BIGINT amount_minor
    }

    school_subjects {
        UUID id PK
        UUID tenant_id FK
        VARCHAR code
        VARCHAR name UK
    }

    library_books {
        UUID id PK
        UUID tenant_id FK
        VARCHAR isbn UK
        VARCHAR title
        VARCHAR author
        INTEGER total_copies
        INTEGER available_copies
    }

    library_loans {
        UUID id PK
        UUID tenant_id FK
        UUID book_id FK
        UUID borrower_user_id FK
        DATE issued_at
        DATE due_date
        DATE returned_at
        VARCHAR status
        UUID issued_by_user_id FK
    }

    school_notices {
        UUID id PK
        UUID tenant_id FK
        UUID author_user_id FK
        VARCHAR title
        TEXT body
        VARCHAR audience
    }

    school_events {
        UUID id PK
        UUID tenant_id FK
        VARCHAR title
        DATE event_date
        VARCHAR category
        UUID created_by_user_id FK
    }

    support_tickets {
        UUID id PK
        UUID tenant_id FK
        UUID created_by_user_id FK
        VARCHAR category
        VARCHAR subject
        VARCHAR status
        UUID resolved_by_user_id FK
    }

    audit_logs {
        UUID id PK
        UUID tenant_id FK
        VARCHAR actor_email
        VARCHAR action
        VARCHAR entity_type
        VARCHAR entity_id
        TIMESTAMPTZ created_at
    }

    ai_knowledge_chunks {
        UUID id PK
        UUID tenant_id FK
        VARCHAR source_type
        UUID source_id
        UUID class_id FK
        VARCHAR title
        TEXT content
        VECTOR embedding
    }

    question_papers {
        UUID id PK
        UUID tenant_id FK
        UUID class_id FK
        UUID created_by_user_id FK
        VARCHAR subject_name
        VARCHAR title
        INTEGER duration_minutes
        INTEGER total_marks
        VARCHAR status
        BOOLEAN quiz_enabled
        BOOLEAN show_answers_to_students
    }

    question_paper_items {
        UUID id PK
        UUID tenant_id FK
        UUID paper_id FK
        INTEGER sort_order
        VARCHAR question_type
        VARCHAR difficulty
        INTEGER marks
        TEXT question_text
        TEXT options_json
        TEXT answer_key
        BOOLEAN approved
    }

    question_paper_submissions {
        UUID id PK
        UUID tenant_id FK
        UUID paper_id FK
        UUID enrollment_id FK
        UUID student_user_id FK
        NUMERIC total_score
        INTEGER max_score
        VARCHAR status
    }

    question_paper_submission_answers {
        UUID id PK
        UUID tenant_id FK
        UUID submission_id FK
        UUID item_id FK
        TEXT student_answer
        NUMERIC marks_awarded
        BOOLEAN is_correct
    }

    %% Core Tenant & Identity Relationships
    tenants ||--o{ roles : "owns"
    tenants ||--o{ users : "owns"
    tenants ||--o{ user_role_assignments : "isolates"
    users ||--o{ user_role_assignments : "assigned"
    roles ||--o{ user_role_assignments : "granted_via"

    %% Classes, Enrollments & Academic Relationships
    tenants ||--o{ school_classes : "owns"
    users |o--o{ school_classes : "class_teacher_of"
    school_classes ||--o{ student_enrollments : "enrolls"
    users ||--o| student_enrollments : "enrolled_as_student"
    users |o--o{ student_enrollments : "parent_of"

    school_classes ||--o{ class_timetable_slots : "schedules"
    users |o--o{ class_timetable_slots : "teaches"

    school_classes ||--o{ attendance_records : "tracks"
    student_enrollments ||--o{ attendance_records : "records"
    users |o--o{ attendance_records : "marked_by"

    school_classes ||--o{ exam_marks : "evaluates"
    student_enrollments ||--o{ exam_marks : "scores"
    users |o--o{ exam_marks : "entered_by"

    school_classes ||--o{ class_assignments : "assigns"
    users |o--o{ class_assignments : "assigned_by"

    student_enrollments ||--o{ leave_requests : "requests_leave"
    users ||--o{ leave_requests : "submitted_by"
    users |o--o{ leave_requests : "reviewed_by"

    student_enrollments ||--o{ student_remarks : "receives"
    users |o--o{ student_remarks : "authored_by"
    users |o--o{ student_remarks : "acknowledged_by"

    %% Fees, Catalog & Library Relationships
    student_enrollments ||--o{ fee_bills : "billed_to"
    users |o--o{ fee_bills : "created_by"
    tenants ||--o{ fee_templates : "defines"
    tenants ||--o{ school_subjects : "defines"

    library_books ||--o{ library_loans : "loaned_via"
    users ||--o{ library_loans : "borrowed_by"
    users |o--o{ library_loans : "issued_by"

    %% Communications, Tickets & Audit
    users ||--o{ school_notices : "publishes"
    users |o--o{ school_events : "schedules"
    users ||--o{ support_tickets : "raises"
    users |o--o{ support_tickets : "resolves"
    tenants ||--o{ audit_logs : "audits"

    %% AI RAG & Question Paper Relationships
    tenants ||--o{ ai_knowledge_chunks : "indexes"
    school_classes |o--o{ ai_knowledge_chunks : "scopes"

    school_classes ||--o{ question_papers : "receives"
    users |o--o{ question_papers : "authors"
    question_papers ||--o{ question_paper_items : "contains"
    question_papers ||--o{ question_paper_submissions : "attempted_in"
    student_enrollments ||--o{ question_paper_submissions : "attempts"
    users ||--o{ question_paper_submissions : "submitted_by"
    question_paper_submissions ||--o{ question_paper_submission_answers : "stores"
    question_paper_items ||--o{ question_paper_submission_answers : "answered_for"
```

---

## 2. Key Database Integrity Rules

1. **Row-Level Security (`FORCE ROW LEVEL SECURITY`):** Every table except `tenants` enforces `tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid`. The runtime DB user `sms_app` has `NOBYPASSRLS`.
2. **Minimum Active Admin Trigger (`enforce_school_has_admin`):** Blocks deleting, suspending, or stripping `SCHOOL_ADMIN` from the last active admin of any school tenant (`tenants.slug <> 'platform'`).
3. **Timetable Conflict Guard (`uq_timetable_teacher_slot`):** Partial unique index on `(tenant_id, day_of_week, period_no, teacher_user_id) WHERE teacher_user_id IS NOT NULL` prevents double-booking a teacher across classes in the same period.
4. **Vector HNSW Index (`idx_ai_chunks_embedding`) & Source Dedup (`uq_ai_chunks_source`):** Accelerates cosine vector search over 768-dimensional Gemini embeddings while keeping synced source documents idempotent.
5. **Single Quiz Submission Guard (`UNIQUE (paper_id, enrollment_id)` & `UNIQUE (submission_id, item_id)`):** Ensures one clean submission per enrolled student per published question paper.
