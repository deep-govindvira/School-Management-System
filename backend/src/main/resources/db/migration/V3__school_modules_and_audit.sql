-- Activity/Audit Log, Student Enrollments, Timetable, Attendance, Fee Ledger, and Library

CREATE TABLE audit_logs (
    id          UUID PRIMARY KEY,
    tenant_id   UUID         NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    actor_email VARCHAR(255) NOT NULL,
    action      VARCHAR(100) NOT NULL,
    entity_type VARCHAR(64)  NOT NULL,
    entity_id   VARCHAR(80),
    details     TEXT,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE student_enrollments (
    id              UUID PRIMARY KEY,
    tenant_id       UUID        NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    class_id        UUID        NOT NULL REFERENCES school_classes(id) ON DELETE CASCADE,
    student_user_id UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    parent_user_id  UUID        REFERENCES users(id) ON DELETE SET NULL,
    roll_number     VARCHAR(32) NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, student_user_id),
    UNIQUE (tenant_id, class_id, roll_number)
);

CREATE TABLE class_timetable_slots (
    id              UUID PRIMARY KEY,
    tenant_id       UUID         NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    class_id        UUID         NOT NULL REFERENCES school_classes(id) ON DELETE CASCADE,
    day_of_week     VARCHAR(16)  NOT NULL,
    period_no       INTEGER      NOT NULL CHECK (period_no > 0),
    start_time      VARCHAR(10)  NOT NULL,
    end_time        VARCHAR(10)  NOT NULL,
    subject_name    VARCHAR(120) NOT NULL,
    teacher_user_id UUID         REFERENCES users(id) ON DELETE SET NULL,
    room            VARCHAR(40),
    UNIQUE (tenant_id, class_id, day_of_week, period_no)
);

CREATE TABLE attendance_records (
    id                UUID PRIMARY KEY,
    tenant_id         UUID        NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    class_id          UUID        NOT NULL REFERENCES school_classes(id) ON DELETE CASCADE,
    enrollment_id     UUID        NOT NULL REFERENCES student_enrollments(id) ON DELETE CASCADE,
    attendance_date   DATE        NOT NULL,
    status            VARCHAR(20) NOT NULL,
    remarks           VARCHAR(255),
    marked_by_user_id UUID        REFERENCES users(id) ON DELETE SET NULL,
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, enrollment_id, attendance_date)
);

CREATE TABLE fee_bills (
    id                 UUID PRIMARY KEY,
    tenant_id          UUID         NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    enrollment_id      UUID         NOT NULL REFERENCES student_enrollments(id) ON DELETE CASCADE,
    bill_no            VARCHAR(64)  NOT NULL,
    title              VARCHAR(150) NOT NULL,
    amount_minor       BIGINT       NOT NULL CHECK (amount_minor > 0),
    due_date           DATE         NOT NULL,
    status             VARCHAR(20)  NOT NULL DEFAULT 'PENDING',
    paid_at            TIMESTAMPTZ,
    payment_ref        VARCHAR(100),
    created_by_user_id UUID         REFERENCES users(id) ON DELETE SET NULL,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, bill_no)
);

CREATE TABLE library_books (
    id               UUID PRIMARY KEY,
    tenant_id        UUID         NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    isbn             VARCHAR(32)  NOT NULL,
    title            VARCHAR(200) NOT NULL,
    author           VARCHAR(150) NOT NULL,
    total_copies     INTEGER      NOT NULL DEFAULT 1 CHECK (total_copies >= 0),
    available_copies INTEGER      NOT NULL DEFAULT 1 CHECK (available_copies >= 0),
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, isbn)
);

CREATE TABLE library_loans (
    id                UUID PRIMARY KEY,
    tenant_id         UUID        NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    book_id           UUID        NOT NULL REFERENCES library_books(id) ON DELETE CASCADE,
    borrower_user_id  UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    issued_at         DATE        NOT NULL DEFAULT CURRENT_DATE,
    due_date          DATE        NOT NULL,
    returned_at       DATE,
    status            VARCHAR(20) NOT NULL DEFAULT 'ISSUED',
    issued_by_user_id UUID        REFERENCES users(id) ON DELETE SET NULL
);

-- Enable PostgreSQL Row-Level Security on all tenant-scoped tables
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'audit_logs',
        'student_enrollments',
        'class_timetable_slots',
        'attendance_records',
        'fee_bills',
        'library_books',
        'library_loans'
    ]
    LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
        EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
        EXECUTE format(
            'CREATE POLICY tenant_isolation ON %I USING (tenant_id = NULLIF(current_setting(''app.current_tenant_id'', true), '''')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting(''app.current_tenant_id'', true), '''')::uuid)',
            tbl
        );
    END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON
    audit_logs,
    student_enrollments,
    class_timetable_slots,
    attendance_records,
    fee_bills,
    library_books,
    library_loans
TO sms_app;

-- ============================================================================
-- Seed Realistic Indian Data Across Modules (Platform + Nalanda)
-- ============================================================================
SELECT set_config('app.current_tenant_id', '00000000-0000-0000-0000-000000000000', true);

INSERT INTO audit_logs (id, tenant_id, actor_email, action, entity_type, entity_id, details) VALUES
('00000000-0070-0001-0001-000000000001', '00000000-0000-0000-0000-000000000000', 'superadmin@vidyasetu.in', 'SCHOOL_REGISTERED', 'SCHOOL', '11111111-1111-1111-1111-111111111111', 'Registered Nalanda Vidya Mandir, Bengaluru (nalanda)'),
('00000000-0070-0001-0001-000000000002', '00000000-0000-0000-0000-000000000000', 'superadmin@vidyasetu.in', 'SCHOOL_REGISTERED', 'SCHOOL', '22222222-2222-2222-2222-222222222222', 'Registered Takshashila Public School, Pune (takshashila)');

-- Nalanda Vidya Mandir, Bengaluru
SELECT set_config('app.current_tenant_id', '11111111-1111-1111-1111-111111111111', true);

INSERT INTO audit_logs (id, tenant_id, actor_email, action, entity_type, entity_id, details) VALUES
('11111111-0070-0001-0001-000000000001', '11111111-1111-1111-1111-111111111111', 'admin@nalanda.edu.in',     'SCHOOL_INITIALIZED', 'SCHOOL', '11111111-1111-1111-1111-111111111111', 'All 7 school roles configured for Nalanda Vidya Mandir'),
('11111111-0070-0001-0001-000000000002', '11111111-1111-1111-1111-111111111111', 'principal@nalanda.edu.in', 'NOTICE_PUBLISHED',   'NOTICE', '11111111-0050-0001-0001-000000000001', 'Published PTM Term 1 announcement');

INSERT INTO student_enrollments (id, tenant_id, class_id, student_user_id, parent_user_id, roll_number)
SELECT
    '11111111-0080-0001-0001-000000000001',
    '11111111-1111-1111-1111-111111111111',
    sc.id,
    stu.id,
    par.id,
    '10A-01'
FROM school_classes sc, users stu, users par
WHERE sc.grade_name = 'Class X' AND sc.section_name = 'A'
  AND stu.email = 'student@nalanda.edu.in'
  AND par.email = 'parent@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO class_timetable_slots (id, tenant_id, class_id, day_of_week, period_no, start_time, end_time, subject_name, teacher_user_id, room)
SELECT
    '11111111-0081-0001-0001-000000000001', '11111111-1111-1111-1111-111111111111', sc.id,
    'MONDAY', 1, '08:30', '09:15', 'Mathematics (Standard)', tch.id, 'Aryabhata Hall 201'
FROM school_classes sc, users tch
WHERE sc.grade_name = 'Class X' AND sc.section_name = 'A' AND tch.email = 'teacher@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO class_timetable_slots (id, tenant_id, class_id, day_of_week, period_no, start_time, end_time, subject_name, teacher_user_id, room)
SELECT
    '11111111-0081-0001-0001-000000000002', '11111111-1111-1111-1111-111111111111', sc.id,
    'MONDAY', 2, '09:20', '10:05', 'Science (Physics & Chemistry)', tch.id, 'CV Raman Lab'
FROM school_classes sc, users tch
WHERE sc.grade_name = 'Class X' AND sc.section_name = 'A' AND tch.email = 'teacher@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO class_timetable_slots (id, tenant_id, class_id, day_of_week, period_no, start_time, end_time, subject_name, teacher_user_id, room)
SELECT
    '11111111-0081-0001-0001-000000000003', '11111111-1111-1111-1111-111111111111', sc.id,
    'TUESDAY', 1, '08:30', '09:15', 'Mathematics (Standard)', tch.id, 'Aryabhata Hall 201'
FROM school_classes sc, users tch
WHERE sc.grade_name = 'Class X' AND sc.section_name = 'A' AND tch.email = 'teacher@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO attendance_records (id, tenant_id, class_id, enrollment_id, attendance_date, status, remarks, marked_by_user_id)
SELECT
    '11111111-0082-0001-0001-000000000001',
    '11111111-1111-1111-1111-111111111111',
    en.class_id,
    en.id,
    CURRENT_DATE - 1,
    'PRESENT',
    'Present in morning assembly',
    tch.id
FROM student_enrollments en, users tch
WHERE en.roll_number = '10A-01' AND tch.email = 'teacher@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO fee_bills (id, tenant_id, enrollment_id, bill_no, title, amount_minor, due_date, status, paid_at, payment_ref, created_by_user_id)
SELECT
    '11111111-0083-0001-0001-000000000001',
    '11111111-1111-1111-1111-111111111111',
    en.id,
    'FEE-NVM-2026-001',
    'Class X Term 1 Tuition & Lab Fee',
    2500000,
    CURRENT_DATE - 15,
    'PAID',
    NOW() - INTERVAL '10 days',
    'UPI-RZP-981204A',
    acc.id
FROM student_enrollments en, users acc
WHERE en.roll_number = '10A-01' AND acc.email = 'accountant@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO fee_bills (id, tenant_id, enrollment_id, bill_no, title, amount_minor, due_date, status, created_by_user_id)
SELECT
    '11111111-0083-0001-0001-000000000002',
    '11111111-1111-1111-1111-111111111111',
    en.id,
    'FEE-NVM-2026-002',
    'Class X Term 2 Tuition & Exam Fee',
    2500000,
    CURRENT_DATE + 15,
    'PENDING',
    acc.id
FROM student_enrollments en, users acc
WHERE en.roll_number = '10A-01' AND acc.email = 'accountant@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO library_books (id, tenant_id, isbn, title, author, total_copies, available_copies) VALUES
('11111111-0084-0001-0001-000000000001', '11111111-1111-1111-1111-111111111111', '978-81-7709-187-8', 'Concepts of Physics (Vol. 1)',     'H. C. Verma',               6, 5),
('11111111-0084-0001-0001-000000000002', '11111111-1111-1111-1111-111111111111', '978-81-7450-634-4', 'Mathematics Textbook for Class X', 'NCERT',                    10, 10),
('11111111-0084-0001-0001-000000000003', '11111111-1111-1111-1111-111111111111', '978-81-7371-146-6', 'Wings of Fire: An Autobiography',  'Dr. A. P. J. Abdul Kalam',  5, 5),
('11111111-0084-0001-0001-000000000004', '11111111-1111-1111-1111-111111111111', '978-0-14-345212-6', 'Malgudi Days',                     'R. K. Narayan',             4, 4);

INSERT INTO library_loans (id, tenant_id, book_id, borrower_user_id, issued_at, due_date, status, issued_by_user_id)
SELECT
    '11111111-0085-0001-0001-000000000001',
    '11111111-1111-1111-1111-111111111111',
    '11111111-0084-0001-0001-000000000001',
    stu.id,
    CURRENT_DATE - 3,
    CURRENT_DATE + 11,
    'ISSUED',
    lib.id
FROM users stu, users lib
WHERE stu.email = 'student@nalanda.edu.in' AND lib.email = 'librarian@nalanda.edu.in'
ON CONFLICT DO NOTHING;
