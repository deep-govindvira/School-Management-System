-- 1. Platform subscriptions & configuration (Super Admin)
ALTER TABLE tenants
    ADD COLUMN IF NOT EXISTS subscription_plan VARCHAR(40) NOT NULL DEFAULT 'GROWTH',
    ADD COLUMN IF NOT EXISTS subscription_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    ADD COLUMN IF NOT EXISTS max_students INT NOT NULL DEFAULT 1000;

CREATE TABLE platform_configs (
    config_key   VARCHAR(100) PRIMARY KEY,
    config_value TEXT         NOT NULL,
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

INSERT INTO platform_configs (config_key, config_value) VALUES
('default_timezone', 'UTC'),
('default_currency', 'USD'),
('library_daily_fine_minor', '100'),
('allow_self_registration', 'false')
ON CONFLICT (config_key) DO NOTHING;

GRANT SELECT, INSERT, UPDATE, DELETE ON platform_configs TO sms_app;

-- 2. Timetable Slots (School Admin manages; Teacher, Student, Parent view)
CREATE TABLE timetable_slots (
    id              UUID PRIMARY KEY,
    tenant_id       UUID        NOT NULL REFERENCES tenants(id),
    section_id      UUID        NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
    subject_id      UUID        NOT NULL REFERENCES subjects(id),
    teacher_id      UUID        NOT NULL REFERENCES users(id),
    day_of_week     VARCHAR(16) NOT NULL,
    period_no       INT         NOT NULL,
    start_time      VARCHAR(10) NOT NULL,
    end_time        VARCHAR(10) NOT NULL,
    room            VARCHAR(40),
    UNIQUE (tenant_id, section_id, day_of_week, period_no)
);

-- 3. Homework (Teacher assigns; Student & Parent view)
CREATE TABLE homeworks (
    id                 UUID PRIMARY KEY,
    tenant_id          UUID         NOT NULL REFERENCES tenants(id),
    section_subject_id UUID         NOT NULL REFERENCES section_subject_allocations(id) ON DELETE CASCADE,
    title              VARCHAR(200) NOT NULL,
    description        TEXT         NOT NULL,
    due_date           DATE         NOT NULL,
    created_by         UUID         NOT NULL REFERENCES users(id),
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 4. Expenses (Accountant records; Accountant & Principal view financial reports)
CREATE TABLE expenses (
    id            UUID PRIMARY KEY,
    tenant_id     UUID         NOT NULL REFERENCES tenants(id),
    category      VARCHAR(80)  NOT NULL,
    description   VARCHAR(255) NOT NULL,
    amount_minor  BIGINT       NOT NULL CHECK (amount_minor > 0),
    currency      VARCHAR(3)   NOT NULL DEFAULT 'USD',
    expense_date  DATE         NOT NULL,
    recorded_by   UUID         NOT NULL REFERENCES users(id),
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 5. Library Fines on Loans (Librarian)
ALTER TABLE library_loans
    ADD COLUMN IF NOT EXISTS fine_minor BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS fine_paid  BOOLEAN NOT NULL DEFAULT FALSE;

-- Enable PostgreSQL RLS on new tenant-scoped tables
DO $$
DECLARE tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY['timetable_slots', 'homeworks', 'expenses'] LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
        EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
        EXECUTE format(
            'CREATE POLICY tenant_isolation ON %I USING (tenant_id = NULLIF(current_setting(''app.current_tenant_id'', true), '''')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting(''app.current_tenant_id'', true), '''')::uuid)',
            tbl
        );
    END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON timetable_slots, homeworks, expenses TO sms_app;

-- 6. Fine-grained permissions for the 8 roles
INSERT INTO permissions (code, module, description) VALUES
('SCHOOL_SETUP_MANAGE', 'academic', 'Manage school settings, academic years, classes, and subjects'),
('APPROVALS_MANAGE', 'attendance', 'Approve or reject leave requests and academic locks'),
('SCHOOL_REPORTS_READ', 'reports', 'View school-wide academic and attendance reports'),
('HOMEWORK_WRITE', 'academic', 'Create and assign homework'),
('HOMEWORK_READ', 'academic', 'View homework assignments'),
('TIMETABLE_MANAGE', 'academic', 'Manage class timetables'),
('TIMETABLE_READ', 'academic', 'View class timetables'),
('EXPENSES_MANAGE', 'billing', 'Record and manage school expenses'),
('FINANCIAL_REPORTS_READ', 'billing', 'View financial summary and reports')
ON CONFLICT (code) DO NOTHING;

-- Assign to SUPER_ADMIN
INSERT INTO role_permissions (role_id, permission_code, tenant_id)
SELECT r.id, p.code, r.tenant_id
FROM roles r CROSS JOIN permissions p
WHERE r.code = 'SUPER_ADMIN'
ON CONFLICT DO NOTHING;

-- Assign to SCHOOL_ADMIN & PRINCIPAL across all school tenants
INSERT INTO role_permissions (role_id, permission_code, tenant_id)
SELECT r.id, p.code, r.tenant_id
FROM roles r CROSS JOIN permissions p
WHERE r.code IN ('SCHOOL_ADMIN', 'PRINCIPAL') AND p.code <> 'PLATFORM_ADMIN'
ON CONFLICT DO NOTHING;

-- Teacher: Attendance, marks, homework, student performance, timetable
INSERT INTO role_permissions (role_id, permission_code, tenant_id)
SELECT r.id, p.code, r.tenant_id
FROM roles r JOIN permissions p ON p.code IN (
    'HOMEWORK_WRITE', 'HOMEWORK_READ', 'TIMETABLE_READ'
)
WHERE r.code = 'TEACHER'
ON CONFLICT DO NOTHING;

-- Accountant: Fee collection, invoices, expenses, financial reports
INSERT INTO role_permissions (role_id, permission_code, tenant_id)
SELECT r.id, p.code, r.tenant_id
FROM roles r JOIN permissions p ON p.code IN (
    'EXPENSES_MANAGE', 'FINANCIAL_REPORTS_READ'
)
WHERE r.code = 'ACCOUNTANT'
ON CONFLICT DO NOTHING;

-- Student: View timetable, attendance, marks, homework, fees
INSERT INTO role_permissions (role_id, permission_code, tenant_id)
SELECT r.id, p.code, r.tenant_id
FROM roles r JOIN permissions p ON p.code IN (
    'TIMETABLE_READ', 'HOMEWORK_READ'
)
WHERE r.code = 'STUDENT'
ON CONFLICT DO NOTHING;

-- Parent: View child's attendance, marks, fees, progress, homework, timetable
INSERT INTO role_permissions (role_id, permission_code, tenant_id)
SELECT r.id, p.code, r.tenant_id
FROM roles r JOIN permissions p ON p.code IN (
    'TIMETABLE_READ', 'HOMEWORK_READ'
)
WHERE r.code = 'PARENT'
ON CONFLICT DO NOTHING;

-- 7. Seed Greenwood timetable, homework, expenses, and sample leave request for approvals
SELECT set_config('app.current_tenant_id', '11111111-1111-1111-1111-111111111111', true);

INSERT INTO timetable_slots (id, tenant_id, section_id, subject_id, teacher_id, day_of_week, period_no, start_time, end_time, room) VALUES
('11111111-0020-0001-0001-000000000001', '11111111-1111-1111-1111-111111111111', '11111111-0009-0001-0001-000000000001', '11111111-0010-0001-0001-000000000001', '11111111-0004-0001-0001-000000000002', 'MONDAY', 1, '08:30', '09:20', 'Room 201'),
('11111111-0020-0001-0001-000000000002', '11111111-1111-1111-1111-111111111111', '11111111-0009-0001-0001-000000000001', '11111111-0010-0001-0001-000000000002', '11111111-0004-0001-0001-000000000002', 'MONDAY', 2, '09:30', '10:20', 'Lab 102'),
('11111111-0020-0001-0001-000000000003', '11111111-1111-1111-1111-111111111111', '11111111-0009-0001-0001-000000000001', '11111111-0010-0001-0001-000000000001', '11111111-0004-0001-0001-000000000002', 'WEDNESDAY', 1, '08:30', '09:20', 'Room 201')
ON CONFLICT DO NOTHING;

INSERT INTO homeworks (id, tenant_id, section_subject_id, title, description, due_date, created_by) VALUES
('11111111-0021-0001-0001-000000000001', '11111111-1111-1111-1111-111111111111', '11111111-0011-0001-0001-000000000001', 'Quadratic Equations Worksheet', 'Complete exercises 1 to 15 from Chapter 4.', '2026-12-12', '11111111-0004-0001-0001-000000000002'),
('11111111-0021-0001-0001-000000000002', '11111111-1111-1111-1111-111111111111', '11111111-0011-0001-0001-000000000002', 'Kinematics Lab Report', 'Submit velocity-time graph observations.', '2026-12-14', '11111111-0004-0001-0001-000000000002')
ON CONFLICT DO NOTHING;

INSERT INTO expenses (id, tenant_id, category, description, amount_minor, currency, expense_date, recorded_by) VALUES
('11111111-0022-0001-0001-000000000001', '11111111-1111-1111-1111-111111111111', 'UTILITIES', 'Monthly Campus Electricity & Internet', 42000, 'USD', '2026-12-01', '11111111-0004-0001-0001-000000000003'),
('11111111-0022-0001-0001-000000000002', '11111111-1111-1111-1111-111111111111', 'LAB_SUPPLIES', 'Physics Lab Equipment Calibration', 18500, 'USD', '2026-12-03', '11111111-0004-0001-0001-000000000003')
ON CONFLICT DO NOTHING;

INSERT INTO leave_requests (id, tenant_id, enrollment_id, start_date, end_date, reason, status) VALUES
('11111111-0023-0001-0001-000000000001', '11111111-1111-1111-1111-111111111111', '11111111-0015-0001-0001-000000000001', '2026-12-08', '2026-12-09', 'Family medical appointment', 'PENDING')
ON CONFLICT DO NOTHING;
