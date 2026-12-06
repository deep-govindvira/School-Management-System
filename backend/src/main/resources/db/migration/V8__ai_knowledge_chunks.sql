-- AI Knowledge Chunks with pgvector + Row-Level Security for Tenant-Isolated RAG

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE ai_knowledge_chunks (
    id          UUID PRIMARY KEY,
    tenant_id   UUID         NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    source_type VARCHAR(40)  NOT NULL,
    source_id   UUID,
    class_id    UUID         REFERENCES school_classes(id) ON DELETE CASCADE,
    title       VARCHAR(200) NOT NULL,
    content     TEXT         NOT NULL,
    embedding   vector(768),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_ai_chunks_source
    ON ai_knowledge_chunks (tenant_id, source_type, source_id)
    WHERE source_id IS NOT NULL;

CREATE INDEX idx_ai_chunks_embedding
    ON ai_knowledge_chunks USING hnsw (embedding vector_cosine_ops);

ALTER TABLE ai_knowledge_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_knowledge_chunks FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON ai_knowledge_chunks
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON ai_knowledge_chunks TO sms_app;

-- Seed baseline searchable knowledge chunks for Nalanda Vidya Mandir (vectors populated when synced with Gemini)
SELECT set_config('app.current_tenant_id', '11111111-1111-1111-1111-111111111111', true);

INSERT INTO ai_knowledge_chunks (id, tenant_id, source_type, source_id, title, content)
SELECT
    id,
    tenant_id,
    'NOTICE',
    id,
    title,
    'School Notice (' || COALESCE(audience, 'ALL') || '): ' || title || ' - ' || body
FROM school_notices
ON CONFLICT DO NOTHING;

INSERT INTO ai_knowledge_chunks (id, tenant_id, source_type, source_id, title, content)
SELECT
    id,
    tenant_id,
    'EVENT',
    id,
    title,
    'School Calendar ' || category || ' on ' || event_date::text || ': ' || title || COALESCE(' - ' || description, '')
FROM school_events
ON CONFLICT DO NOTHING;

INSERT INTO ai_knowledge_chunks (id, tenant_id, source_type, source_id, title, content)
SELECT
    id,
    tenant_id,
    'LIBRARY_BOOK',
    id,
    title,
    'Library Book: ' || title || ' by ' || author || ' (ISBN ' || isbn || '), ' || available_copies || ' of ' || total_copies || ' copies available.'
FROM library_books
ON CONFLICT DO NOTHING;

INSERT INTO ai_knowledge_chunks (id, tenant_id, source_type, source_id, class_id, title, content)
SELECT
    ca.id,
    ca.tenant_id,
    'ASSIGNMENT',
    ca.id,
    ca.class_id,
    ca.title,
    'Homework (' || sc.grade_name || ' - ' || sc.section_name || ', ' || ca.subject_name || ', due ' || ca.due_date::text || '): ' || ca.title || COALESCE(' - ' || ca.description, '')
FROM class_assignments ca
JOIN school_classes sc ON sc.id = ca.class_id
ON CONFLICT DO NOTHING;

INSERT INTO ai_knowledge_chunks (id, tenant_id, source_type, source_id, title, content)
SELECT
    id,
    tenant_id,
    'FEE_TEMPLATE',
    id,
    title,
    'Standard Fee Head: ' || title || ' - INR ' || (amount_minor / 100)::text
FROM fee_templates
ON CONFLICT DO NOTHING;
