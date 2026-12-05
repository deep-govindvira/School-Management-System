-- Additional permissions for Super Admin (platform) and Librarian (library)
INSERT INTO permissions (code, module, description) VALUES
('PLATFORM_ADMIN', 'platform', 'Manage platform-wide school tenants'),
('LIBRARY_READ', 'library', 'View library catalog and book loans'),
('LIBRARY_MANAGE', 'library', 'Manage library books and issue/return loans');

-- Library tables (tenant-scoped with PostgreSQL RLS)
CREATE TABLE library_books (
    id               UUID PRIMARY KEY,
    tenant_id        UUID         NOT NULL REFERENCES tenants(id),
    isbn             VARCHAR(32)  NOT NULL,
    title            VARCHAR(200) NOT NULL,
    author           VARCHAR(150) NOT NULL,
    total_copies     INT          NOT NULL DEFAULT 1 CHECK (total_copies >= 0),
    available_copies INT          NOT NULL DEFAULT 1 CHECK (available_copies >= 0),
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, isbn)
);

CREATE TABLE library_loans (
    id            UUID PRIMARY KEY,
    tenant_id     UUID        NOT NULL REFERENCES tenants(id),
    book_id       UUID        NOT NULL REFERENCES library_books(id),
    student_id    UUID        NOT NULL REFERENCES students(id),
    issued_at     DATE        NOT NULL DEFAULT CURRENT_DATE,
    due_date      DATE        NOT NULL,
    returned_at   DATE,
    status        VARCHAR(20) NOT NULL DEFAULT 'ISSUED'
);

ALTER TABLE library_books ENABLE ROW LEVEL SECURITY;
ALTER TABLE library_books FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON library_books
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE library_loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE library_loans FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON library_loans
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON library_books, library_loans TO sms_app;

-- Platform control-plane tenant for SUPER_ADMIN
INSERT INTO tenants (id, slug, name, timezone, currency) VALUES
('00000000-0000-0000-0000-000000000000', 'platform', 'EduCloud Platform Control Plane', 'UTC', 'USD');

SELECT set_config('app.current_tenant_id', '00000000-0000-0000-0000-000000000000', true);

INSERT INTO roles (id, tenant_id, code, name) VALUES
('00000000-0003-0001-0001-000000000001', '00000000-0000-0000-0000-000000000000', 'SUPER_ADMIN', 'Super Admin');

INSERT INTO role_permissions (role_id, permission_code, tenant_id)
SELECT '00000000-0003-0001-0001-000000000001', code, '00000000-0000-0000-0000-000000000000' FROM permissions;

INSERT INTO users (id, tenant_id, cognito_sub, email, full_name, phone) VALUES
('00000000-0004-0001-0001-000000000001', '00000000-0000-0000-0000-000000000000', 'superadmin@educloud.local', 'superadmin@educloud.local', 'Platform Super Admin', '+1-555-0001');

INSERT INTO user_role_assignments (id, tenant_id, user_id, role_id) VALUES
('00000000-0005-0001-0001-000000000001', '00000000-0000-0000-0000-000000000000', '00000000-0004-0001-0001-000000000001', '00000000-0003-0001-0001-000000000001');

-- Greenwood tenant: add SCHOOL_ADMIN, STUDENT, LIBRARIAN + update Principal/Teacher/Parent permissions
SELECT set_config('app.current_tenant_id', '11111111-1111-1111-1111-111111111111', true);

UPDATE roles SET name = 'Principal' WHERE code = 'PRINCIPAL';
UPDATE roles SET name = 'Teacher' WHERE code = 'TEACHER';
UPDATE roles SET name = 'Parent' WHERE code = 'PARENT';

INSERT INTO roles (id, tenant_id, code, name) VALUES
('11111111-0003-0001-0001-000000000005', '11111111-1111-1111-1111-111111111111', 'SCHOOL_ADMIN', 'School Admin'),
('11111111-0003-0001-0001-000000000006', '11111111-1111-1111-1111-111111111111', 'STUDENT', 'Student'),
('11111111-0003-0001-0001-000000000007', '11111111-1111-1111-1111-111111111111', 'LIBRARIAN', 'Librarian');

-- Principal & School Admin get all school permissions (excluding PLATFORM_ADMIN)
INSERT INTO role_permissions (role_id, permission_code, tenant_id)
SELECT '11111111-0003-0001-0001-000000000001', code, '11111111-1111-1111-1111-111111111111'
FROM permissions WHERE code <> 'PLATFORM_ADMIN'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_code, tenant_id)
SELECT '11111111-0003-0001-0001-000000000005', code, '11111111-1111-1111-1111-111111111111'
FROM permissions WHERE code <> 'PLATFORM_ADMIN';

-- Student permissions
INSERT INTO role_permissions (role_id, permission_code, tenant_id) VALUES
('11111111-0003-0001-0001-000000000006', 'TENANT_READ', '11111111-1111-1111-1111-111111111111'),
('11111111-0003-0001-0001-000000000006', 'ATTENDANCE_READ', '11111111-1111-1111-1111-111111111111'),
('11111111-0003-0001-0001-000000000006', 'GRADEBOOK_READ', '11111111-1111-1111-1111-111111111111'),
('11111111-0003-0001-0001-000000000006', 'BILLING_PAY', '11111111-1111-1111-1111-111111111111'),
('11111111-0003-0001-0001-000000000006', 'LIBRARY_READ', '11111111-1111-1111-1111-111111111111');

-- Librarian permissions
INSERT INTO role_permissions (role_id, permission_code, tenant_id) VALUES
('11111111-0003-0001-0001-000000000007', 'TENANT_READ', '11111111-1111-1111-1111-111111111111'),
('11111111-0003-0001-0001-000000000007', 'STUDENT_READ', '11111111-1111-1111-1111-111111111111'),
('11111111-0003-0001-0001-000000000007', 'LIBRARY_READ', '11111111-1111-1111-1111-111111111111'),
('11111111-0003-0001-0001-000000000007', 'LIBRARY_MANAGE', '11111111-1111-1111-1111-111111111111');

-- Also grant LIBRARY_READ to TEACHER and PARENT
INSERT INTO role_permissions (role_id, permission_code, tenant_id) VALUES
('11111111-0003-0001-0001-000000000002', 'LIBRARY_READ', '11111111-1111-1111-1111-111111111111'),
('11111111-0003-0001-0001-000000000004', 'LIBRARY_READ', '11111111-1111-1111-1111-111111111111');

-- Seed demo users for SCHOOL_ADMIN, STUDENT, LIBRARIAN in Greenwood
INSERT INTO users (id, tenant_id, cognito_sub, email, full_name, phone) VALUES
('11111111-0004-0001-0001-000000000005', '11111111-1111-1111-1111-111111111111', 'admin@greenwood.edu', 'admin@greenwood.edu', 'Clara Morales', '+1-555-0105'),
('11111111-0004-0001-0001-000000000006', '11111111-1111-1111-1111-111111111111', 'student@greenwood.edu', 'student@greenwood.edu', 'Liam Jenkins', '+1-555-0106'),
('11111111-0004-0001-0001-000000000007', '11111111-1111-1111-1111-111111111111', 'librarian@greenwood.edu', 'librarian@greenwood.edu', 'Hannah Brooks', '+1-555-0107');

INSERT INTO user_role_assignments (id, tenant_id, user_id, role_id, campus_id) VALUES
('11111111-0005-0001-0001-000000000005', '11111111-1111-1111-1111-111111111111', '11111111-0004-0001-0001-000000000005', '11111111-0003-0001-0001-000000000005', '11111111-0001-0001-0001-000000000001'),
('11111111-0005-0001-0001-000000000006', '11111111-1111-1111-1111-111111111111', '11111111-0004-0001-0001-000000000006', '11111111-0003-0001-0001-000000000006', '11111111-0001-0001-0001-000000000001'),
('11111111-0005-0001-0001-000000000007', '11111111-1111-1111-1111-111111111111', '11111111-0004-0001-0001-000000000007', '11111111-0003-0001-0001-000000000007', '11111111-0001-0001-0001-000000000001');

-- Link Liam Jenkins student record to student@greenwood.edu
UPDATE students
SET user_id = '11111111-0004-0001-0001-000000000006'
WHERE id = '11111111-0013-0001-0001-000000000001';

-- Seed sample library catalog
INSERT INTO library_books (id, tenant_id, isbn, title, author, total_copies, available_copies) VALUES
('11111111-0018-0001-0001-000000000001', '11111111-1111-1111-1111-111111111111', '978-0-13-468599-1', 'Effective Java', 'Joshua Bloch', 4, 4),
('11111111-0018-0001-0001-000000000002', '11111111-1111-1111-1111-111111111111', '978-0-262-03384-8', 'Introduction to Algorithms', 'Cormen et al.', 3, 3),
('11111111-0018-0001-0001-000000000003', '11111111-1111-1111-1111-111111111111', '978-0-14-028333-4', 'Clean Architecture in Practice', 'K. Reynolds', 5, 5);

-- Seed remaining school roles for Riverside tenant
SELECT set_config('app.current_tenant_id', '22222222-2222-2222-2222-222222222222', true);

UPDATE roles SET name = 'Principal' WHERE code = 'PRINCIPAL';

INSERT INTO roles (id, tenant_id, code, name) VALUES
('22222222-0003-0001-0001-000000000002', '22222222-2222-2222-2222-222222222222', 'SCHOOL_ADMIN', 'School Admin'),
('22222222-0003-0001-0001-000000000003', '22222222-2222-2222-2222-222222222222', 'TEACHER', 'Teacher'),
('22222222-0003-0001-0001-000000000004', '22222222-2222-2222-2222-222222222222', 'ACCOUNTANT', 'Accountant'),
('22222222-0003-0001-0001-000000000005', '22222222-2222-2222-2222-222222222222', 'PARENT', 'Parent'),
('22222222-0003-0001-0001-000000000006', '22222222-2222-2222-2222-222222222222', 'STUDENT', 'Student'),
('22222222-0003-0001-0001-000000000007', '22222222-2222-2222-2222-222222222222', 'LIBRARIAN', 'Librarian');

INSERT INTO role_permissions (role_id, permission_code, tenant_id)
SELECT '22222222-0003-0001-0001-000000000002', code, '22222222-2222-2222-2222-222222222222'
FROM permissions WHERE code <> 'PLATFORM_ADMIN';
