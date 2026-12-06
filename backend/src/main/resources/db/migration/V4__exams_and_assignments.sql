-- Exams / Report Card Marks and Class Homework / Assignments

CREATE TABLE exam_marks (
    id                 UUID PRIMARY KEY,
    tenant_id          UUID          NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    class_id           UUID          NOT NULL REFERENCES school_classes(id) ON DELETE CASCADE,
    enrollment_id      UUID          NOT NULL REFERENCES student_enrollments(id) ON DELETE CASCADE,
    exam_name          VARCHAR(100)  NOT NULL,
    subject_name       VARCHAR(100)  NOT NULL,
    marks_obtained     NUMERIC(6,2)  NOT NULL CHECK (marks_obtained >= 0),
    max_marks          NUMERIC(6,2)  NOT NULL CHECK (max_marks > 0),
    remarks            VARCHAR(200),
    entered_by_user_id UUID          REFERENCES users(id) ON DELETE SET NULL,
    created_at         TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, enrollment_id, exam_name, subject_name)
);

CREATE TABLE class_assignments (
    id                 UUID PRIMARY KEY,
    tenant_id          UUID         NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    class_id           UUID         NOT NULL REFERENCES school_classes(id) ON DELETE CASCADE,
    subject_name       VARCHAR(100) NOT NULL,
    title              VARCHAR(200) NOT NULL,
    description        TEXT,
    due_date           DATE         NOT NULL,
    assigned_by_user_id UUID        REFERENCES users(id) ON DELETE SET NULL,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'exam_marks',
        'class_assignments'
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
    exam_marks,
    class_assignments
TO sms_app;

-- ============================================================================
-- Seed Sample Marks & Assignments for Nalanda Vidya Mandir
-- ============================================================================
SELECT set_config('app.current_tenant_id', '11111111-1111-1111-1111-111111111111', true);

INSERT INTO exam_marks (
    id, tenant_id, class_id, enrollment_id, exam_name, subject_name,
    marks_obtained, max_marks, remarks, entered_by_user_id
)
SELECT
    '11111111-0086-0001-0001-000000000001',
    '11111111-1111-1111-1111-111111111111',
    en.class_id,
    en.id,
    'Term 1 Examination',
    'Mathematics (Standard)',
    92.00,
    100.00,
    'Strong problem-solving in Trigonometry & Quadratic Equations',
    tch.id
FROM student_enrollments en, users tch
WHERE en.roll_number = '10A-01' AND tch.email = 'teacher@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO exam_marks (
    id, tenant_id, class_id, enrollment_id, exam_name, subject_name,
    marks_obtained, max_marks, remarks, entered_by_user_id
)
SELECT
    '11111111-0086-0001-0001-000000000002',
    '11111111-1111-1111-1111-111111111111',
    en.class_id,
    en.id,
    'Term 1 Examination',
    'Science (Physics & Chemistry)',
    86.50,
    100.00,
    'Good practical lab work; revise ray diagrams',
    tch.id
FROM student_enrollments en, users tch
WHERE en.roll_number = '10A-01' AND tch.email = 'teacher@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO class_assignments (
    id, tenant_id, class_id, subject_name, title, description, due_date, assigned_by_user_id
)
SELECT
    '11111111-0087-0001-0001-000000000001',
    '11111111-1111-1111-1111-111111111111',
    sc.id,
    'Mathematics (Standard)',
    'NCERT Chapter 8: Trigonometry Practice Sheet',
    'Solve Exercise 8.4 Questions 1–5 in fair notebook and show identity steps.',
    CURRENT_DATE + 4,
    tch.id
FROM school_classes sc, users tch
WHERE sc.grade_name = 'Class X' AND sc.section_name = 'A' AND tch.email = 'teacher@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO class_assignments (
    id, tenant_id, class_id, subject_name, title, description, due_date, assigned_by_user_id
)
SELECT
    '11111111-0087-0001-0001-000000000002',
    '11111111-1111-1111-1111-111111111111',
    sc.id,
    'Science (Physics & Chemistry)',
    'Ray Diagrams & Focal Length Record',
    'Complete concave mirror and convex lens ray diagrams on graph paper.',
    CURRENT_DATE + 7,
    tch.id
FROM school_classes sc, users tch
WHERE sc.grade_name = 'Class X' AND sc.section_name = 'A' AND tch.email = 'teacher@nalanda.edu.in'
ON CONFLICT DO NOTHING;
