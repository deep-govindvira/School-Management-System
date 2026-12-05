CREATE TABLE fee_structures (
    id                UUID PRIMARY KEY,
    tenant_id         UUID         NOT NULL REFERENCES tenants(id),
    academic_year_id  UUID         NOT NULL REFERENCES academic_years(id),
    grade_level_id    UUID         NOT NULL REFERENCES grade_levels(id),
    name              VARCHAR(150) NOT NULL,
    amount_minor      BIGINT       NOT NULL CHECK (amount_minor >= 0),
    currency          VARCHAR(3)   NOT NULL DEFAULT 'USD',
    frequency         VARCHAR(20)  NOT NULL DEFAULT 'TERM',
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE invoices (
    id              UUID PRIMARY KEY,
    tenant_id       UUID         NOT NULL REFERENCES tenants(id),
    enrollment_id   UUID         NOT NULL REFERENCES enrollments(id),
    term_id         UUID         REFERENCES terms(id),
    invoice_no      VARCHAR(64)  NOT NULL,
    total_minor     BIGINT       NOT NULL CHECK (total_minor >= 0),
    paid_minor      BIGINT       NOT NULL DEFAULT 0 CHECK (paid_minor >= 0),
    balance_minor   BIGINT       NOT NULL CHECK (balance_minor >= 0),
    currency        VARCHAR(3)   NOT NULL DEFAULT 'USD',
    due_date        DATE         NOT NULL,
    status          VARCHAR(20)  NOT NULL DEFAULT 'ISSUED',
    version         BIGINT       NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, invoice_no)
);

CREATE TABLE invoice_line_items (
    id                UUID PRIMARY KEY,
    tenant_id         UUID         NOT NULL REFERENCES tenants(id),
    invoice_id        UUID         NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    fee_structure_id  UUID         REFERENCES fee_structures(id),
    description       VARCHAR(200) NOT NULL,
    amount_minor      BIGINT       NOT NULL
);

CREATE TABLE payments (
    id               UUID PRIMARY KEY,
    tenant_id        UUID         NOT NULL REFERENCES tenants(id),
    invoice_id       UUID         NOT NULL REFERENCES invoices(id),
    idempotency_key  VARCHAR(128) NOT NULL,
    gateway          VARCHAR(40)  NOT NULL,
    gateway_tx_id    VARCHAR(128),
    amount_minor     BIGINT       NOT NULL CHECK (amount_minor > 0),
    status           VARCHAR(20)  NOT NULL DEFAULT 'PENDING',
    receipt_s3_key   VARCHAR(512),
    paid_at          TIMESTAMPTZ,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, idempotency_key)
);

-- Strictly append-only financial ledger
CREATE TABLE ledger_entries (
    id              UUID PRIMARY KEY,
    tenant_id       UUID        NOT NULL REFERENCES tenants(id),
    invoice_id      UUID        NOT NULL REFERENCES invoices(id),
    payment_id      UUID        REFERENCES payments(id),
    entry_type      VARCHAR(30) NOT NULL,
    amount_minor    BIGINT      NOT NULL,
    reference       VARCHAR(200),
    posted_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE announcements (
    id              UUID PRIMARY KEY,
    tenant_id       UUID         NOT NULL REFERENCES tenants(id),
    campus_id       UUID         REFERENCES campuses(id),
    section_id      UUID         REFERENCES sections(id),
    author_user_id  UUID         NOT NULL REFERENCES users(id),
    title           VARCHAR(200) NOT NULL,
    body            TEXT         NOT NULL,
    audience_scope  VARCHAR(30)  NOT NULL DEFAULT 'SCHOOL',
    published_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE notification_deliveries (
    id              UUID PRIMARY KEY,
    tenant_id       UUID         NOT NULL REFERENCES tenants(id),
    recipient_email VARCHAR(255) NOT NULL,
    channel         VARCHAR(20)  NOT NULL,
    subject         VARCHAR(255) NOT NULL,
    status          VARCHAR(20)  NOT NULL DEFAULT 'QUEUED',
    provider_msg_id VARCHAR(128),
    error_message   TEXT,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_logs (
    id              UUID PRIMARY KEY,
    tenant_id       UUID         NOT NULL REFERENCES tenants(id),
    actor_user_id   UUID         REFERENCES users(id),
    action          VARCHAR(100) NOT NULL,
    entity_type     VARCHAR(80)  NOT NULL,
    entity_id       VARCHAR(80),
    details_json    TEXT,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_invoices_enrollment ON invoices (tenant_id, enrollment_id);
CREATE INDEX idx_audit_logs_created ON audit_logs (tenant_id, created_at DESC);

DO $$
DECLARE tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'fee_structures', 'invoices', 'invoice_line_items', 'payments',
        'ledger_entries', 'announcements', 'notification_deliveries', 'audit_logs'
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
