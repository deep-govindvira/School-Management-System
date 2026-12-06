-- Student Remarks / PTM Feedback, School Subjects, and Fee Templates

CREATE TABLE student_remarks (
    id                      UUID PRIMARY KEY,
    tenant_id               UUID        NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    enrollment_id           UUID        NOT NULL REFERENCES student_enrollments(id) ON DELETE CASCADE,
    author_user_id          UUID        REFERENCES users(id) ON DELETE SET NULL,
    category                VARCHAR(30) NOT NULL,
    note                    TEXT        NOT NULL,
    acknowledged_at         TIMESTAMPTZ,
    acknowledged_by_user_id UUID        REFERENCES users(id) ON DELETE SET NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE school_subjects (
    id         UUID PRIMARY KEY,
    tenant_id  UUID         NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    code       VARCHAR(24)  NOT NULL,
    name       VARCHAR(120) NOT NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, name)
);

CREATE TABLE fee_templates (
    id           UUID PRIMARY KEY,
    tenant_id    UUID         NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    title        VARCHAR(150) NOT NULL,
    amount_minor BIGINT       NOT NULL CHECK (amount_minor > 0),
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, title)
);

DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'student_remarks',
        'school_subjects',
        'fee_templates'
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
    student_remarks,
    school_subjects,
    fee_templates
TO sms_app;

-- ============================================================================
-- Seed Subjects, Fee Templates & Student Remark for Nalanda Vidya Mandir
-- ============================================================================
SELECT set_config('app.current_tenant_id', '11111111-1111-1111-1111-111111111111', true);

INSERT INTO school_subjects (id, tenant_id, code, name) VALUES
('11111111-0090-0001-0001-000000000001', '11111111-1111-1111-1111-111111111111', 'MATH-10', 'Mathematics (Standard)'),
('11111111-0090-0001-0001-000000000002', '11111111-1111-1111-1111-111111111111', 'SCI-10',  'Science (Physics & Chemistry)'),
('11111111-0090-0001-0001-000000000003', '11111111-1111-1111-1111-111111111111', 'ENG-10',  'English Communicative'),
('11111111-0090-0001-0001-000000000004', '11111111-1111-1111-1111-111111111111', 'SST-10',  'Social Science'),
('11111111-0090-0001-0001-000000000005', '11111111-1111-1111-1111-111111111111', 'CS-10',   'Computer Applications')
ON CONFLICT DO NOTHING;

INSERT INTO fee_templates (id, tenant_id, title, amount_minor) VALUES
('11111111-0091-0001-0001-000000000001', '11111111-1111-1111-1111-111111111111', 'Term Tuition & Lab Fee',          2500000),
('11111111-0091-0001-0001-000000000002', '11111111-1111-1111-1111-111111111111', 'Annual Library & Sports Fee',      450000),
('11111111-0091-0001-0001-000000000003', '11111111-1111-1111-1111-111111111111', 'School Transport Fee (Quarterly)', 720000)
ON CONFLICT DO NOTHING;

INSERT INTO student_remarks (id, tenant_id, enrollment_id, author_user_id, category, note)
SELECT
    '11111111-0092-0001-0001-000000000001',
    '11111111-1111-1111-1111-111111111111',
    en.id,
    tch.id,
    'APPRECIATION',
    'Consistent class participation in Trigonometry; keep practicing timed mock papers before Term 2.'
FROM student_enrollments en, users tch
WHERE en.roll_number = '10A-01' AND tch.email = 'teacher@nalanda.edu.in'
ON CONFLICT DO NOTHING;
