CREATE TABLE academic_years (
    id              UUID PRIMARY KEY,
    tenant_id       UUID         NOT NULL REFERENCES tenants(id),
    campus_id       UUID         NOT NULL REFERENCES campuses(id),
    name            VARCHAR(64)  NOT NULL,
    start_date      DATE         NOT NULL,
    end_date        DATE         NOT NULL,
    status          VARCHAR(20)  NOT NULL DEFAULT 'PLANNING',
    version         BIGINT       NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, campus_id, name)
);

CREATE TABLE terms (
    id                UUID PRIMARY KEY,
    tenant_id         UUID         NOT NULL REFERENCES tenants(id),
    academic_year_id  UUID         NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    name              VARCHAR(64)  NOT NULL,
    sequence_order    INT          NOT NULL,
    start_date        DATE         NOT NULL,
    end_date          DATE         NOT NULL,
    is_locked         BOOLEAN      NOT NULL DEFAULT FALSE,
    UNIQUE (tenant_id, academic_year_id, name)
);

CREATE TABLE grade_levels (
    id              UUID PRIMARY KEY,
    tenant_id       UUID         NOT NULL REFERENCES tenants(id),
    campus_id       UUID         NOT NULL REFERENCES campuses(id),
    code            VARCHAR(32)  NOT NULL,
    name            VARCHAR(100) NOT NULL,
    sort_order      INT          NOT NULL,
    UNIQUE (tenant_id, campus_id, code)
);

CREATE TABLE sections (
    id                UUID PRIMARY KEY,
    tenant_id         UUID         NOT NULL REFERENCES tenants(id),
    academic_year_id  UUID         NOT NULL REFERENCES academic_years(id),
    grade_level_id    UUID         NOT NULL REFERENCES grade_levels(id),
    name              VARCHAR(32)  NOT NULL,
    homeroom_teacher_id UUID       REFERENCES users(id),
    capacity          INT          NOT NULL DEFAULT 40,
    UNIQUE (tenant_id, academic_year_id, grade_level_id, name)
);

CREATE TABLE subjects (
    id              UUID PRIMARY KEY,
    tenant_id       UUID         NOT NULL REFERENCES tenants(id),
    code            VARCHAR(32)  NOT NULL,
    name            VARCHAR(120) NOT NULL,
    is_elective     BOOLEAN      NOT NULL DEFAULT FALSE,
    UNIQUE (tenant_id, code)
);

CREATE TABLE section_subject_allocations (
    id                UUID PRIMARY KEY,
    tenant_id         UUID         NOT NULL REFERENCES tenants(id),
    academic_year_id  UUID         NOT NULL REFERENCES academic_years(id),
    section_id        UUID         NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
    subject_id        UUID         NOT NULL REFERENCES subjects(id),
    teacher_id        UUID         NOT NULL REFERENCES users(id),
    UNIQUE (tenant_id, academic_year_id, section_id, subject_id)
);

CREATE TABLE students (
    id              UUID PRIMARY KEY,
    tenant_id       UUID         NOT NULL REFERENCES tenants(id),
    user_id         UUID         REFERENCES users(id),
    admission_no    VARCHAR(50)  NOT NULL,
    first_name      VARCHAR(100) NOT NULL,
    last_name       VARCHAR(100) NOT NULL,
    date_of_birth   DATE         NOT NULL,
    gender          VARCHAR(20),
    photo_s3_key    VARCHAR(512),
    status          VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    version         BIGINT       NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, admission_no)
);

CREATE TABLE guardians (
    id              UUID PRIMARY KEY,
    tenant_id       UUID         NOT NULL REFERENCES tenants(id),
    user_id         UUID         REFERENCES users(id),
    full_name       VARCHAR(200) NOT NULL,
    email           VARCHAR(255) NOT NULL,
    phone           VARCHAR(32)  NOT NULL,
    occupation      VARCHAR(120),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, email)
);

CREATE TABLE student_guardian_links (
    id                       UUID PRIMARY KEY,
    tenant_id                UUID        NOT NULL REFERENCES tenants(id),
    student_id               UUID        NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    guardian_id              UUID        NOT NULL REFERENCES guardians(id) ON DELETE CASCADE,
    relationship             VARCHAR(40) NOT NULL,
    is_primary_payer         BOOLEAN     NOT NULL DEFAULT FALSE,
    can_pickup               BOOLEAN     NOT NULL DEFAULT TRUE,
    receives_academic_alerts BOOLEAN     NOT NULL DEFAULT TRUE,
    UNIQUE (tenant_id, student_id, guardian_id)
);

CREATE TABLE enrollments (
    id                UUID PRIMARY KEY,
    tenant_id         UUID        NOT NULL REFERENCES tenants(id),
    student_id        UUID        NOT NULL REFERENCES students(id),
    academic_year_id  UUID        NOT NULL REFERENCES academic_years(id),
    section_id        UUID        NOT NULL REFERENCES sections(id),
    roll_number       VARCHAR(32),
    status            VARCHAR(20) NOT NULL DEFAULT 'ENROLLED',
    enrolled_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, student_id, academic_year_id)
);

CREATE INDEX idx_enrollments_section ON enrollments (tenant_id, section_id);
CREATE INDEX idx_allocations_teacher ON section_subject_allocations (tenant_id, teacher_id);

-- RLS Policies
DO $$
DECLARE tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'academic_years', 'terms', 'grade_levels', 'sections', 'subjects',
        'section_subject_allocations', 'students', 'guardians',
        'student_guardian_links', 'enrollments'
    ] LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
        EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
        EXECUTE format(
            'CREATE POLICY tenant_isolation ON %I USING (tenant_id = NULLIF(current_setting(''app.current_tenant_id'', true), '''')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting(''app.current_tenant_id'', true), '''')::uuid)',
            tbl
        );
    END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO sms_app;
