-- Notices & Classes tables with strict PostgreSQL Row-Level Security

CREATE TABLE school_notices (
    id             UUID PRIMARY KEY,
    tenant_id      UUID         NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    author_user_id UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title          VARCHAR(200) NOT NULL,
    body           TEXT         NOT NULL,
    audience       VARCHAR(30)  NOT NULL DEFAULT 'ALL',
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE school_classes (
    id               UUID PRIMARY KEY,
    tenant_id        UUID        NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    grade_name       VARCHAR(64) NOT NULL,
    section_name     VARCHAR(32) NOT NULL,
    academic_year    VARCHAR(32) NOT NULL DEFAULT '2026-2027',
    class_teacher_id UUID        REFERENCES users(id) ON DELETE SET NULL,
    capacity         INTEGER     NOT NULL DEFAULT 40 CHECK (capacity > 0),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, academic_year, grade_name, section_name)
);

ALTER TABLE school_notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE school_notices FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON school_notices
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE school_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE school_classes FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON school_classes
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON school_notices, school_classes TO sms_app;

-- Seed initial notices & classes for Nalanda Vidya Mandir, Bengaluru
SELECT set_config('app.current_tenant_id', '11111111-1111-1111-1111-111111111111', true);

INSERT INTO school_notices (id, tenant_id, author_user_id, title, body, audience)
SELECT
    '11111111-0050-0001-0001-000000000001',
    '11111111-1111-1111-1111-111111111111',
    u.id,
    'Parent-Teacher Meeting (PTM) – Term 1',
    'Parents and guardians of Classes IX & X are invited to meet class teachers this Saturday from 9:30 AM to 1:00 PM at Nalanda Bengaluru Campus.',
    'ALL'
FROM users u
WHERE u.email = 'principal@nalanda.edu.in'
ON CONFLICT (id) DO NOTHING;

INSERT INTO school_notices (id, tenant_id, author_user_id, title, body, audience)
SELECT
    '11111111-0050-0001-0001-000000000002',
    '11111111-1111-1111-1111-111111111111',
    u.id,
    'Staff Coordination Briefing',
    'All teaching and library staff are requested to assemble in the conference hall at 3:15 PM on Friday for annual academic calendar review.',
    'STAFF'
FROM users u
WHERE u.email = 'principal@nalanda.edu.in'
ON CONFLICT (id) DO NOTHING;

INSERT INTO school_classes (id, tenant_id, grade_name, section_name, academic_year, class_teacher_id, capacity)
SELECT
    '11111111-0060-0001-0001-000000000001',
    '11111111-1111-1111-1111-111111111111',
    'Class X',
    'A',
    '2026-2027',
    u.id,
    40
FROM users u
WHERE u.email = 'teacher@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO school_classes (id, tenant_id, grade_name, section_name, academic_year, class_teacher_id, capacity)
VALUES (
    '11111111-0060-0001-0001-000000000002',
    '11111111-1111-1111-1111-111111111111',
    'Class IX',
    'A',
    '2026-2027',
    NULL,
    40
)
ON CONFLICT DO NOTHING;

-- Seed initial notice & class for Takshashila Public School, Pune
SELECT set_config('app.current_tenant_id', '22222222-2222-2222-2222-222222222222', true);

INSERT INTO school_notices (id, tenant_id, author_user_id, title, body, audience)
SELECT
    '22222222-0050-0001-0001-000000000001',
    '22222222-2222-2222-2222-222222222222',
    u.id,
    'Welcome to Academic Year 2026–2027',
    'Classes have commenced smoothly across Kothrud Campus. Please contact the school office for student ID cards and timetable updates.',
    'ALL'
FROM users u
WHERE u.email = 'principal@takshashila.edu.in'
ON CONFLICT (id) DO NOTHING;

INSERT INTO school_classes (id, tenant_id, grade_name, section_name, academic_year, class_teacher_id, capacity)
VALUES (
    '22222222-0060-0001-0001-000000000001',
    '22222222-2222-2222-2222-222222222222',
    'Class IX',
    'A',
    '2026-2027',
    NULL,
    35
)
ON CONFLICT DO NOTHING;
