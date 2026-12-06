-- School Helpdesk / Support Tickets

CREATE TABLE support_tickets (
    id                  UUID PRIMARY KEY,
    tenant_id           UUID         NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    created_by_user_id  UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category            VARCHAR(30)  NOT NULL,
    subject             VARCHAR(180) NOT NULL,
    description         TEXT         NOT NULL,
    status              VARCHAR(20)  NOT NULL DEFAULT 'OPEN',
    resolution_note     VARCHAR(300),
    resolved_by_user_id UUID         REFERENCES users(id) ON DELETE SET NULL,
    resolved_at         TIMESTAMPTZ,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_tickets FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON support_tickets
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON support_tickets TO sms_app;

-- ============================================================================
-- Seed Sample Helpdesk Ticket for Nalanda Vidya Mandir
-- ============================================================================
SELECT set_config('app.current_tenant_id', '11111111-1111-1111-1111-111111111111', true);

INSERT INTO support_tickets (
    id, tenant_id, created_by_user_id, category, subject, description, status
)
SELECT
    '11111111-0093-0001-0001-000000000001',
    '11111111-1111-1111-1111-111111111111',
    par.id,
    'FEES',
    'Request for Term 1 Consolidated Fee Certificate',
    'Could the accounts office please confirm if consolidated annual tuition receipts can be collected for tax filing?',
    'OPEN'
FROM users par WHERE par.email = 'parent@nalanda.edu.in'
ON CONFLICT DO NOTHING;
