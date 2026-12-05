-- Application runtime role with NOBYPASSRLS for strict PostgreSQL Row-Level Security
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sms_app') THEN
        CREATE ROLE sms_app LOGIN PASSWORD 'sms_app_password' NOBYPASSRLS NOSUPERUSER NOCREATEDB NOCREATEROLE;
    END IF;
END $$;

GRANT USAGE ON SCHEMA public TO sms_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO sms_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO sms_app;

-- 1. Schools / Platform Control Plane
CREATE TABLE tenants (
    id         UUID PRIMARY KEY,
    slug       VARCHAR(63)  NOT NULL UNIQUE,
    name       VARCHAR(200) NOT NULL,
    status     VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    version    BIGINT       NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 2. System & School Roles (SUPER_ADMIN, SCHOOL_ADMIN, PRINCIPAL, TEACHER, ACCOUNTANT, PARENT, STUDENT, LIBRARIAN)
CREATE TABLE roles (
    id        UUID PRIMARY KEY,
    tenant_id UUID         NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    code      VARCHAR(50)  NOT NULL,
    name      VARCHAR(100) NOT NULL,
    is_system BOOLEAN      NOT NULL DEFAULT TRUE,
    UNIQUE (tenant_id, code)
);

-- 3. Users
CREATE TABLE users (
    id          UUID PRIMARY KEY,
    tenant_id   UUID         NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    cognito_sub VARCHAR(128) NOT NULL,
    email       VARCHAR(255) NOT NULL,
    full_name   VARCHAR(200) NOT NULL,
    phone       VARCHAR(32),
    status      VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    version     BIGINT       NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, email),
    UNIQUE (tenant_id, cognito_sub)
);

-- 4. User-Role Assignments
CREATE TABLE user_role_assignments (
    id         UUID PRIMARY KEY,
    tenant_id  UUID        NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id    UUID        NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, user_id, role_id)
);

-- Strict Row-Level Security on tenant-scoped tables
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE roles FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON roles
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE users FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON users
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE user_role_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_role_assignments FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON user_role_assignments
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO sms_app;

-- Enforce invariant: every school (non-platform tenant) must always have at least one active SCHOOL_ADMIN
CREATE OR REPLACE FUNCTION enforce_school_has_admin()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    target_tenant_id UUID;
    target_slug      VARCHAR(63);
    admin_count      INTEGER;
BEGIN
    IF TG_TABLE_NAME = 'tenants' THEN
        target_tenant_id := NEW.id;
    ELSIF TG_OP = 'DELETE' THEN
        target_tenant_id := OLD.tenant_id;
    ELSE
        target_tenant_id := NEW.tenant_id;
    END IF;

    SELECT slug INTO target_slug FROM tenants WHERE id = target_tenant_id;
    IF target_slug IS NULL OR target_slug = 'platform' THEN
        RETURN NULL;
    END IF;

    SELECT COUNT(*) INTO admin_count
    FROM user_role_assignments ura
    JOIN roles r ON r.id = ura.role_id
    JOIN users u ON u.id = ura.user_id
    WHERE ura.tenant_id = target_tenant_id
      AND r.code = 'SCHOOL_ADMIN'
      AND u.status = 'ACTIVE';

    IF admin_count < 1 THEN
        RAISE EXCEPTION 'School (%) must have at least one active SCHOOL_ADMIN', target_slug
            USING ERRCODE = 'check_violation';
    END IF;

    RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER trg_school_requires_admin_on_tenant
    AFTER INSERT OR UPDATE ON tenants
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION enforce_school_has_admin();

CREATE CONSTRAINT TRIGGER trg_school_requires_admin_on_assignment
    AFTER DELETE OR UPDATE ON user_role_assignments
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION enforce_school_has_admin();

CREATE CONSTRAINT TRIGGER trg_school_requires_admin_on_user
    AFTER DELETE OR UPDATE OF status ON users
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION enforce_school_has_admin();

-- ============================================================================
-- Seed Platform Control Plane (SUPER_ADMIN) + Two Indian Schools (All 8 Roles)
-- ============================================================================
INSERT INTO tenants (id, slug, name, status) VALUES
('00000000-0000-0000-0000-000000000000', 'platform',    'VidyaSetu Platform',              'ACTIVE'),
('11111111-1111-1111-1111-111111111111', 'nalanda',     'Nalanda Vidya Mandir, Bengaluru', 'ACTIVE'),
('22222222-2222-2222-2222-222222222222', 'takshashila', 'Takshashila Public School, Pune', 'ACTIVE');

-- 0. Platform (SUPER_ADMIN)
SELECT set_config('app.current_tenant_id', '00000000-0000-0000-0000-000000000000', true);

INSERT INTO roles (id, tenant_id, code, name) VALUES
('00000000-0003-0001-0001-000000000001', '00000000-0000-0000-0000-000000000000', 'SUPER_ADMIN', 'Super Admin');

INSERT INTO users (id, tenant_id, cognito_sub, email, full_name, phone) VALUES
('00000000-0004-0001-0001-000000000001', '00000000-0000-0000-0000-000000000000', 'superadmin@vidyasetu.in', 'superadmin@vidyasetu.in', 'Rajeshwar Kulkarni', '+91-98201-10001');

INSERT INTO user_role_assignments (id, tenant_id, user_id, role_id) VALUES
('00000000-0005-0001-0001-000000000001', '00000000-0000-0000-0000-000000000000', '00000000-0004-0001-0001-000000000001', '00000000-0003-0001-0001-000000000001');

-- 1. Nalanda Vidya Mandir, Bengaluru (all 7 school roles + demo users)
SELECT set_config('app.current_tenant_id', '11111111-1111-1111-1111-111111111111', true);

INSERT INTO roles (id, tenant_id, code, name) VALUES
('11111111-0003-0001-0001-000000000001', '11111111-1111-1111-1111-111111111111', 'PRINCIPAL',    'Principal'),
('11111111-0003-0001-0001-000000000002', '11111111-1111-1111-1111-111111111111', 'TEACHER',      'Teacher'),
('11111111-0003-0001-0001-000000000003', '11111111-1111-1111-1111-111111111111', 'ACCOUNTANT',   'Accountant'),
('11111111-0003-0001-0001-000000000004', '11111111-1111-1111-1111-111111111111', 'PARENT',       'Parent'),
('11111111-0003-0001-0001-000000000005', '11111111-1111-1111-1111-111111111111', 'SCHOOL_ADMIN', 'School Admin'),
('11111111-0003-0001-0001-000000000006', '11111111-1111-1111-1111-111111111111', 'STUDENT',      'Student'),
('11111111-0003-0001-0001-000000000007', '11111111-1111-1111-1111-111111111111', 'LIBRARIAN',    'Librarian');

INSERT INTO users (id, tenant_id, cognito_sub, email, full_name, phone) VALUES
('11111111-0004-0001-0001-000000000001', '11111111-1111-1111-1111-111111111111', 'principal@nalanda.edu.in',  'principal@nalanda.edu.in',  'Dr. Meera Deshmukh', '+91-98450-11002'),
('11111111-0004-0001-0001-000000000002', '11111111-1111-1111-1111-111111111111', 'teacher@nalanda.edu.in',    'teacher@nalanda.edu.in',    'Rohan Sharma',       '+91-98450-11003'),
('11111111-0004-0001-0001-000000000003', '11111111-1111-1111-1111-111111111111', 'accountant@nalanda.edu.in', 'accountant@nalanda.edu.in', 'Priya Subramanian',  '+91-98450-11004'),
('11111111-0004-0001-0001-000000000004', '11111111-1111-1111-1111-111111111111', 'parent@nalanda.edu.in',     'parent@nalanda.edu.in',     'Anjali Verma',       '+91-98450-11006'),
('11111111-0004-0001-0001-000000000005', '11111111-1111-1111-1111-111111111111', 'admin@nalanda.edu.in',      'admin@nalanda.edu.in',      'Kavita Iyer',        '+91-98450-11001'),
('11111111-0004-0001-0001-000000000006', '11111111-1111-1111-1111-111111111111', 'student@nalanda.edu.in',    'student@nalanda.edu.in',    'Aarav Verma',        '+91-98450-11007'),
('11111111-0004-0001-0001-000000000007', '11111111-1111-1111-1111-111111111111', 'librarian@nalanda.edu.in',  'librarian@nalanda.edu.in',  'Sunita Menon',       '+91-98450-11005');

INSERT INTO user_role_assignments (id, tenant_id, user_id, role_id) VALUES
('11111111-0005-0001-0001-000000000001', '11111111-1111-1111-1111-111111111111', '11111111-0004-0001-0001-000000000001', '11111111-0003-0001-0001-000000000001'),
('11111111-0005-0001-0001-000000000002', '11111111-1111-1111-1111-111111111111', '11111111-0004-0001-0001-000000000002', '11111111-0003-0001-0001-000000000002'),
('11111111-0005-0001-0001-000000000003', '11111111-1111-1111-1111-111111111111', '11111111-0004-0001-0001-000000000003', '11111111-0003-0001-0001-000000000003'),
('11111111-0005-0001-0001-000000000004', '11111111-1111-1111-1111-111111111111', '11111111-0004-0001-0001-000000000004', '11111111-0003-0001-0001-000000000004'),
('11111111-0005-0001-0001-000000000005', '11111111-1111-1111-1111-111111111111', '11111111-0004-0001-0001-000000000005', '11111111-0003-0001-0001-000000000005'),
('11111111-0005-0001-0001-000000000006', '11111111-1111-1111-1111-111111111111', '11111111-0004-0001-0001-000000000006', '11111111-0003-0001-0001-000000000006'),
('11111111-0005-0001-0001-000000000007', '11111111-1111-1111-1111-111111111111', '11111111-0004-0001-0001-000000000007', '11111111-0003-0001-0001-000000000007');

-- 2. Takshashila Public School, Pune (all 7 school roles + mandatory SCHOOL_ADMIN + PRINCIPAL)
SELECT set_config('app.current_tenant_id', '22222222-2222-2222-2222-222222222222', true);

INSERT INTO roles (id, tenant_id, code, name) VALUES
('22222222-0003-0001-0001-000000000001', '22222222-2222-2222-2222-222222222222', 'PRINCIPAL',    'Principal'),
('22222222-0003-0001-0001-000000000002', '22222222-2222-2222-2222-222222222222', 'SCHOOL_ADMIN', 'School Admin'),
('22222222-0003-0001-0001-000000000003', '22222222-2222-2222-2222-222222222222', 'TEACHER',      'Teacher'),
('22222222-0003-0001-0001-000000000004', '22222222-2222-2222-2222-222222222222', 'ACCOUNTANT',   'Accountant'),
('22222222-0003-0001-0001-000000000005', '22222222-2222-2222-2222-222222222222', 'PARENT',       'Parent'),
('22222222-0003-0001-0001-000000000006', '22222222-2222-2222-2222-222222222222', 'STUDENT',      'Student'),
('22222222-0003-0001-0001-000000000007', '22222222-2222-2222-2222-222222222222', 'LIBRARIAN',    'Librarian');

INSERT INTO users (id, tenant_id, cognito_sub, email, full_name, phone) VALUES
('22222222-0004-0001-0001-000000000001', '22222222-2222-2222-2222-222222222222', 'principal@takshashila.edu.in', 'principal@takshashila.edu.in', 'Dr. Vikramaditya Rao', '+91-98220-33001'),
('22222222-0004-0001-0001-000000000002', '22222222-2222-2222-2222-222222222222', 'admin@takshashila.edu.in',     'admin@takshashila.edu.in',     'Meenakshi Joshi',      '+91-98220-33002');

INSERT INTO user_role_assignments (id, tenant_id, user_id, role_id) VALUES
('22222222-0005-0001-0001-000000000001', '22222222-2222-2222-2222-222222222222', '22222222-0004-0001-0001-000000000001', '22222222-0003-0001-0001-000000000001'),
('22222222-0005-0001-0001-000000000002', '22222222-2222-2222-2222-222222222222', '22222222-0004-0001-0001-000000000002', '22222222-0003-0001-0001-000000000002');
