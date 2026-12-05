CREATE TABLE attendance_sessions (
    id                    UUID PRIMARY KEY,
    tenant_id             UUID        NOT NULL REFERENCES tenants(id),
    section_id            UUID        NOT NULL REFERENCES sections(id),
    subject_allocation_id UUID        REFERENCES section_subject_allocations(id),
    session_date          DATE        NOT NULL,
    marked_by_user_id     UUID        NOT NULL REFERENCES users(id),
    lock_status           VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, section_id, session_date, subject_allocation_id)
);

-- Uniqueness when subject_allocation_id IS NULL (daily homeroom attendance)
CREATE UNIQUE INDEX uniq_daily_attendance_session
    ON attendance_sessions (tenant_id, section_id, session_date)
    WHERE subject_allocation_id IS NULL;

CREATE TABLE attendance_records (
    id              UUID PRIMARY KEY,
    tenant_id       UUID        NOT NULL REFERENCES tenants(id),
    session_id      UUID        NOT NULL REFERENCES attendance_sessions(id) ON DELETE CASCADE,
    enrollment_id   UUID        NOT NULL REFERENCES enrollments(id),
    status          VARCHAR(20) NOT NULL,
    remarks         VARCHAR(255),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, session_id, enrollment_id)
);

CREATE TABLE leave_requests (
    id              UUID PRIMARY KEY,
    tenant_id       UUID        NOT NULL REFERENCES tenants(id),
    enrollment_id   UUID        NOT NULL REFERENCES enrollments(id),
    start_date      DATE        NOT NULL,
    end_date        DATE        NOT NULL,
    reason          TEXT        NOT NULL,
    attachment_key  VARCHAR(512),
    status          VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    reviewed_by     UUID        REFERENCES users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE assessments (
    id                    UUID PRIMARY KEY,
    tenant_id             UUID           NOT NULL REFERENCES tenants(id),
    term_id               UUID           NOT NULL REFERENCES terms(id),
    section_subject_id    UUID           NOT NULL REFERENCES section_subject_allocations(id),
    title                 VARCHAR(150)   NOT NULL,
    assessment_type       VARCHAR(32)    NOT NULL,
    max_marks             NUMERIC(6,2)   NOT NULL,
    weight_pct            NUMERIC(5,2)   NOT NULL DEFAULT 100.00,
    due_date              DATE,
    version               BIGINT         NOT NULL DEFAULT 0,
    created_at            TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

CREATE TABLE assessment_scores (
    id              UUID PRIMARY KEY,
    tenant_id       UUID           NOT NULL REFERENCES tenants(id),
    assessment_id   UUID           NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
    enrollment_id   UUID           NOT NULL REFERENCES enrollments(id),
    marks_obtained  NUMERIC(6,2),
    is_absent       BOOLEAN        NOT NULL DEFAULT FALSE,
    remarks         VARCHAR(255),
    version         BIGINT         NOT NULL DEFAULT 0,
    updated_at      TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, assessment_id, enrollment_id)
);

CREATE TABLE report_cards (
    id              UUID PRIMARY KEY,
    tenant_id       UUID           NOT NULL REFERENCES tenants(id),
    enrollment_id   UUID           NOT NULL REFERENCES enrollments(id),
    term_id         UUID           NOT NULL REFERENCES terms(id),
    percentage      NUMERIC(5,2),
    gpa             NUMERIC(4,2),
    letter_grade    VARCHAR(8),
    status          VARCHAR(20)    NOT NULL DEFAULT 'QUEUED',
    s3_object_key   VARCHAR(512),
    published_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, enrollment_id, term_id)
);

CREATE INDEX idx_attendance_records_enrollment ON attendance_records (tenant_id, enrollment_id);
CREATE INDEX idx_assessment_scores_enrollment ON assessment_scores (tenant_id, enrollment_id);

DO $$
DECLARE tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'attendance_sessions', 'attendance_records', 'leave_requests',
        'assessments', 'assessment_scores', 'report_cards'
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
