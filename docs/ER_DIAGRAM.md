# Entity-Relationship Diagram

Full schema relationships across all **25 active PostgreSQL tables** (`tenants` + 24 RLS-isolated tenant tables after Flyway `V1`–`V11`).

```mermaid
erDiagram
    tenants ||--o{ roles : "defines"
    tenants ||--o{ users : "contains"
    tenants ||--o{ school_classes : "organizes"
    tenants ||--o{ school_subjects : "catalogs"
    tenants ||--o{ fee_templates : "defines"
    tenants ||--o{ library_books : "owns"
    tenants ||--o{ school_notices : "publishes"
    tenants ||--o{ school_events : "schedules"
    tenants ||--o{ support_tickets : "tracks"
    tenants ||--o{ audit_logs : "records"

    users ||--o{ user_role_assignments : "holds"
    roles ||--o{ user_role_assignments : "assigned_via"

    users ||--o{ school_classes : "class_teacher"
    school_classes ||--o{ student_enrollments : "enrolls"
    users ||--o{ student_enrollments : "student"
    users ||--o{ student_enrollments : "parent"

    school_classes ||--o{ class_timetable_slots : "has_slots"
    users ||--o{ class_timetable_slots : "teaches"

    school_classes ||--o{ attendance_records : "tracks"
    student_enrollments ||--o{ attendance_records : "logs"
    users ||--o{ attendance_records : "marked_by"

    school_classes ||--o{ exam_marks : "evaluates"
    student_enrollments ||--o{ exam_marks : "scores"
    users ||--o{ exam_marks : "entered_by"

    school_classes ||--o{ class_assignments : "assigns"
    users ||--o{ class_assignments : "assigned_by"

    student_enrollments ||--o{ fee_bills : "billed"
    users ||--o{ fee_bills : "created_by"

    student_enrollments ||--o{ leave_requests : "requests"
    users ||--o{ leave_requests : "submitted_by"
    users ||--o{ leave_requests : "reviewed_by"

    student_enrollments ||--o{ student_remarks : "receives"
    users ||--o{ student_remarks : "authored_by"
    users ||--o{ student_remarks : "acknowledged_by"

    library_books ||--o{ library_loans : "loaned_via"
    users ||--o{ library_loans : "borrowed_by"
    users ||--o{ library_loans : "issued_by"

    users ||--o{ school_notices : "authored_by"
    users ||--o{ school_events : "created_by"
    users ||--o{ support_tickets : "created_by"
    users ||--o{ support_tickets : "resolved_by"

    school_classes ||--o{ question_papers : "has_papers"
    users ||--o{ question_papers : "created_by"
    question_papers ||--o{ question_paper_items : "contains"
    question_papers ||--o{ question_paper_submissions : "receives"
    student_enrollments ||--o{ question_paper_submissions : "submits"
    users ||--o{ question_paper_submissions : "student_user"
    question_paper_submissions ||--o{ question_paper_submission_answers : "has_answers"
    question_paper_items ||--o{ question_paper_submission_answers : "answered_for"

    tenants {
        uuid id PK
        varchar slug UK
        varchar name
        varchar status
    }
    roles {
        uuid id PK
        uuid tenant_id FK
        varchar code
        varchar name
    }
    users {
        uuid id PK
        uuid tenant_id FK
        varchar cognito_sub
        varchar email
        varchar full_name
        varchar status
    }
    user_role_assignments {
        uuid id PK
        uuid tenant_id FK
        uuid user_id FK
        uuid role_id FK
    }
    school_classes {
        uuid id PK
        uuid tenant_id FK
        varchar grade_name
        varchar section_name
        varchar academic_year
        uuid class_teacher_id FK
    }
    student_enrollments {
        uuid id PK
        uuid tenant_id FK
        uuid class_id FK
        uuid student_user_id FK
        uuid parent_user_id FK
        varchar roll_number
    }
    class_timetable_slots {
        uuid id PK
        uuid tenant_id FK
        uuid class_id FK
        varchar day_of_week
        int period_no
        varchar subject_name
        uuid teacher_user_id FK
    }
    attendance_records {
        uuid id PK
        uuid tenant_id FK
        uuid class_id FK
        uuid enrollment_id FK
        date attendance_date
        varchar status
    }
    exam_marks {
        uuid id PK
        uuid tenant_id FK
        uuid class_id FK
        uuid enrollment_id FK
        varchar exam_name
        varchar subject_name
        numeric marks_obtained
        numeric max_marks
    }
    class_assignments {
        uuid id PK
        uuid tenant_id FK
        uuid class_id FK
        varchar subject_name
        varchar title
        date due_date
    }
    leave_requests {
        uuid id PK
        uuid tenant_id FK
        uuid enrollment_id FK
        uuid submitted_by_user_id FK
        date from_date
        date to_date
        varchar status
    }
    student_remarks {
        uuid id PK
        uuid tenant_id FK
        uuid enrollment_id FK
        uuid author_user_id FK
        varchar category
        timestamptz acknowledged_at
    }
    fee_templates {
        uuid id PK
        uuid tenant_id FK
        varchar title
        bigint amount_minor
    }
    fee_bills {
        uuid id PK
        uuid tenant_id FK
        uuid enrollment_id FK
        varchar bill_no
        bigint amount_minor
        varchar status
    }
    library_books {
        uuid id PK
        uuid tenant_id FK
        varchar isbn
        varchar title
        int total_copies
        int available_copies
    }
    library_loans {
        uuid id PK
        uuid tenant_id FK
        uuid book_id FK
        uuid borrower_user_id FK
        varchar status
    }
    school_notices {
        uuid id PK
        uuid tenant_id FK
        uuid author_user_id FK
        varchar title
        varchar audience
    }
    school_events {
        uuid id PK
        uuid tenant_id FK
        varchar title
        date event_date
        varchar category
    }
    school_subjects {
        uuid id PK
        uuid tenant_id FK
        varchar code
        varchar name
    }
    support_tickets {
        uuid id PK
        uuid tenant_id FK
        uuid created_by_user_id FK
        varchar category
        varchar status
    }
    audit_logs {
        uuid id PK
        uuid tenant_id FK
        varchar actor_email
        varchar action
        varchar entity_type
    }
    question_papers {
        uuid id PK
        uuid tenant_id FK
        uuid class_id FK
        varchar subject_name
        varchar title
        varchar status
        boolean quiz_enabled
    }
    question_paper_items {
        uuid id PK
        uuid tenant_id FK
        uuid paper_id FK
        varchar question_type
        int marks
        boolean approved
    }
    question_paper_submissions {
        uuid id PK
        uuid tenant_id FK
        uuid paper_id FK
        uuid enrollment_id FK
        numeric total_score
        varchar status
    }
    question_paper_submission_answers {
        uuid id PK
        uuid tenant_id FK
        uuid submission_id FK
        uuid item_id FK
        numeric marks_awarded
        boolean is_correct
    }
```
