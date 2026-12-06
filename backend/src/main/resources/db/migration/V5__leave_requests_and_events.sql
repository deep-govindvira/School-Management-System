-- Leave Requests, School Calendar Events, and Timetable Teacher Conflict Guard

CREATE TABLE leave_requests (
    id                   UUID PRIMARY KEY,
    tenant_id            UUID         NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    enrollment_id        UUID         NOT NULL REFERENCES student_enrollments(id) ON DELETE CASCADE,
    submitted_by_user_id UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    from_date            DATE         NOT NULL,
    to_date              DATE         NOT NULL,
    reason               VARCHAR(300) NOT NULL,
    status               VARCHAR(20)  NOT NULL DEFAULT 'PENDING',
    review_note          VARCHAR(300),
    reviewed_by_user_id  UUID         REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at          TIMESTAMPTZ,
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CHECK (to_date >= from_date)
);

CREATE TABLE school_events (
    id                 UUID PRIMARY KEY,
    tenant_id          UUID         NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    title              VARCHAR(180) NOT NULL,
    event_date         DATE         NOT NULL,
    category           VARCHAR(30)  NOT NULL,
    description        TEXT,
    created_by_user_id UUID         REFERENCES users(id) ON DELETE SET NULL,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_timetable_teacher_slot
    ON class_timetable_slots (tenant_id, day_of_week, period_no, teacher_user_id)
    WHERE teacher_user_id IS NOT NULL;

DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'leave_requests',
        'school_events'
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
    leave_requests,
    school_events
TO sms_app;

-- ============================================================================
-- Seed Leave Request & Calendar Events for Nalanda Vidya Mandir
-- ============================================================================
SELECT set_config('app.current_tenant_id', '11111111-1111-1111-1111-111111111111', true);

INSERT INTO leave_requests (
    id, tenant_id, enrollment_id, submitted_by_user_id, from_date, to_date, reason, status
)
SELECT
    '11111111-0088-0001-0001-000000000001',
    '11111111-1111-1111-1111-111111111111',
    en.id,
    par.id,
    CURRENT_DATE + 5,
    CURRENT_DATE + 6,
    'Family function in Mysuru; will complete missed classwork upon return.',
    'PENDING'
FROM student_enrollments en, users par
WHERE en.roll_number = '10A-01' AND par.email = 'parent@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO school_events (
    id, tenant_id, title, event_date, category, description, created_by_user_id
)
SELECT
    '11111111-0089-0001-0001-000000000001',
    '11111111-1111-1111-1111-111111111111',
    'National Mathematics Day Exhibition',
    CURRENT_DATE + 10,
    'EVENT',
    'Inter-house mathematics models and Vedic Maths quiz in Aryabhata Hall.',
    pr.id
FROM users pr WHERE pr.email = 'principal@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO school_events (
    id, tenant_id, title, event_date, category, description, created_by_user_id
)
SELECT
    '11111111-0089-0001-0001-000000000002',
    '11111111-1111-1111-1111-111111111111',
    'Term 2 Pre-Board / Unit Assessment',
    CURRENT_DATE + 20,
    'EXAM',
    'Core subjects assessment across Classes IX and X.',
    pr.id
FROM users pr WHERE pr.email = 'principal@nalanda.edu.in'
ON CONFLICT DO NOTHING;

INSERT INTO school_events (
    id, tenant_id, title, event_date, category, description, created_by_user_id
)
SELECT
    '11111111-0089-0001-0001-000000000003',
    '11111111-1111-1111-1111-111111111111',
    'Winter Break / Makar Sankranti Holiday',
    CURRENT_DATE + 35,
    'HOLIDAY',
    'School closed for festival break; classes resume the following Monday.',
    pr.id
FROM users pr WHERE pr.email = 'principal@nalanda.edu.in'
ON CONFLICT DO NOTHING;
