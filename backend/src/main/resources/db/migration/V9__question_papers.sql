-- AI Question Papers, Approval Items & Interactive Quiz Submissions

CREATE TABLE question_papers (
    id                       UUID PRIMARY KEY,
    tenant_id                UUID          NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    class_id                 UUID          NOT NULL REFERENCES school_classes(id) ON DELETE CASCADE,
    created_by_user_id       UUID          REFERENCES users(id) ON DELETE SET NULL,
    subject_name             VARCHAR(120)  NOT NULL,
    title                    VARCHAR(200)  NOT NULL,
    instructions             TEXT,
    source_file_name         VARCHAR(255),
    source_mime_type         VARCHAR(120),
    duration_minutes         INTEGER       NOT NULL DEFAULT 30,
    total_marks              INTEGER       NOT NULL DEFAULT 0,
    status                   VARCHAR(20)   NOT NULL DEFAULT 'DRAFT',
    quiz_enabled             BOOLEAN       NOT NULL DEFAULT TRUE,
    show_answers_to_students BOOLEAN       NOT NULL DEFAULT FALSE,
    published_at             TIMESTAMPTZ,
    created_at               TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at               TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_question_papers_class_status
    ON question_papers (tenant_id, class_id, status);

ALTER TABLE question_papers ENABLE ROW LEVEL SECURITY;
ALTER TABLE question_papers FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON question_papers
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON question_papers TO sms_app;

CREATE TABLE question_paper_items (
    id            UUID PRIMARY KEY,
    tenant_id     UUID         NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    paper_id      UUID         NOT NULL REFERENCES question_papers(id) ON DELETE CASCADE,
    sort_order    INTEGER      NOT NULL DEFAULT 1,
    question_type VARCHAR(24)  NOT NULL,
    difficulty    VARCHAR(16)  NOT NULL DEFAULT 'MEDIUM',
    marks         INTEGER      NOT NULL DEFAULT 1,
    question_text TEXT         NOT NULL,
    options_json  TEXT,
    answer_key    TEXT         NOT NULL,
    explanation   TEXT,
    approved      BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_question_paper_items_paper
    ON question_paper_items (tenant_id, paper_id, sort_order);

ALTER TABLE question_paper_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE question_paper_items FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON question_paper_items
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON question_paper_items TO sms_app;

CREATE TABLE question_paper_submissions (
    id              UUID PRIMARY KEY,
    tenant_id       UUID          NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    paper_id        UUID          NOT NULL REFERENCES question_papers(id) ON DELETE CASCADE,
    enrollment_id   UUID          NOT NULL REFERENCES student_enrollments(id) ON DELETE CASCADE,
    student_user_id UUID          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    total_score     NUMERIC(6,2)  NOT NULL DEFAULT 0,
    max_score       INTEGER       NOT NULL DEFAULT 0,
    status          VARCHAR(24)   NOT NULL DEFAULT 'AUTO_GRADED',
    submitted_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    graded_at       TIMESTAMPTZ,
    UNIQUE (paper_id, enrollment_id)
);

ALTER TABLE question_paper_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE question_paper_submissions FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON question_paper_submissions
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON question_paper_submissions TO sms_app;

CREATE TABLE question_paper_submission_answers (
    id               UUID PRIMARY KEY,
    tenant_id        UUID          NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    submission_id    UUID          NOT NULL REFERENCES question_paper_submissions(id) ON DELETE CASCADE,
    item_id          UUID          NOT NULL REFERENCES question_paper_items(id) ON DELETE CASCADE,
    student_answer   TEXT,
    marks_awarded    NUMERIC(6,2)  NOT NULL DEFAULT 0,
    is_correct       BOOLEAN,
    teacher_feedback TEXT,
    UNIQUE (submission_id, item_id)
);

ALTER TABLE question_paper_submission_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE question_paper_submission_answers FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON question_paper_submission_answers
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON question_paper_submission_answers TO sms_app;

-- ============================================================================
-- Seed Sample Published Question Papers for Nalanda Vidya Mandir
-- ============================================================================
SELECT set_config('app.current_tenant_id', '11111111-1111-1111-1111-111111111111', true);

INSERT INTO question_papers (
    id, tenant_id, class_id, created_by_user_id, subject_name, title,
    instructions, source_file_name, source_mime_type, duration_minutes, total_marks,
    status, quiz_enabled, show_answers_to_students, published_at
)
SELECT
    '11111111-0094-0001-0001-000000000001',
    '11111111-1111-1111-1111-111111111111',
    en.class_id,
    tch.id,
    'Science',
    'Force & Laws of Motion — Unit Check',
    'All questions are compulsory. Select the best option for objective questions and write concise answers for subjective questions.',
    'chapter-9-force-motion-notes.pdf',
    'application/pdf',
    20,
    6,
    'PUBLISHED',
    TRUE,
    TRUE,
    NOW()
FROM student_enrollments en
JOIN users stu ON stu.id = en.student_user_id AND stu.email = 'student@nalanda.edu.in'
JOIN users tch ON tch.email = 'teacher@nalanda.edu.in'
LIMIT 1
ON CONFLICT DO NOTHING;

INSERT INTO question_paper_items (
    id, tenant_id, paper_id, sort_order, question_type, difficulty, marks,
    question_text, options_json, answer_key, explanation, approved
)
SELECT
    '11111111-0095-0001-0001-000000000001',
    '11111111-1111-1111-1111-111111111111',
    qp.id,
    1,
    'MCQ',
    'EASY',
    1,
    'Which law of motion states that every action has an equal and opposite reaction?',
    '["Newton''s First Law","Newton''s Second Law","Newton''s Third Law","Law of Conservation of Energy"]',
    'Newton''s Third Law',
    'Newton''s Third Law of Motion explains action-reaction force pairs acting on two different bodies.',
    TRUE
FROM question_papers qp WHERE qp.id = '11111111-0094-0001-0001-000000000001'
ON CONFLICT DO NOTHING;

INSERT INTO question_paper_items (
    id, tenant_id, paper_id, sort_order, question_type, difficulty, marks,
    question_text, options_json, answer_key, explanation, approved
)
SELECT
    '11111111-0095-0001-0001-000000000002',
    '11111111-1111-1111-1111-111111111111',
    qp.id,
    2,
    'TRUE_FALSE',
    'EASY',
    1,
    'Linear momentum of an object is defined as the product of its mass and velocity.',
    '["True","False"]',
    'True',
    'Momentum p = m × v, where m is mass and v is velocity.',
    TRUE
FROM question_papers qp WHERE qp.id = '11111111-0094-0001-0001-000000000001'
ON CONFLICT DO NOTHING;

INSERT INTO question_paper_items (
    id, tenant_id, paper_id, sort_order, question_type, difficulty, marks,
    question_text, options_json, answer_key, explanation, approved
)
SELECT
    '11111111-0095-0001-0001-000000000003',
    '11111111-1111-1111-1111-111111111111',
    qp.id,
    3,
    'SHORT_ANSWER',
    'MEDIUM',
    4,
    'State Newton''s Second Law of Motion and write the SI unit of Force.',
    NULL,
    'The rate of change of momentum of an object is directly proportional to the applied unbalanced force (F = ma). The SI unit of force is Newton (N).',
    'Mention both F = ma proportionality and the SI unit Newton (kg·m/s²).',
    TRUE
FROM question_papers qp WHERE qp.id = '11111111-0094-0001-0001-000000000001'
ON CONFLICT DO NOTHING;

INSERT INTO question_paper_submissions (
    id, tenant_id, paper_id, enrollment_id, student_user_id, total_score, max_score, status, graded_at
)
SELECT
    '11111111-0096-0001-0001-000000000001',
    '11111111-1111-1111-1111-111111111111',
    '11111111-0094-0001-0001-000000000001',
    en.id,
    en.student_user_id,
    5.50,
    6,
    'REVIEWED',
    NOW()
FROM student_enrollments en
JOIN users stu ON stu.id = en.student_user_id AND stu.email = 'student@nalanda.edu.in'
LIMIT 1
ON CONFLICT DO NOTHING;

INSERT INTO question_paper_submission_answers (
    id, tenant_id, submission_id, item_id, student_answer, marks_awarded, is_correct, teacher_feedback
)
SELECT
    '11111111-0097-0001-0001-000000000001',
    '11111111-1111-1111-1111-111111111111',
    sub.id,
    '11111111-0095-0001-0001-000000000001',
    'Newton''s Third Law',
    1.00,
    TRUE,
    NULL
FROM question_paper_submissions sub WHERE sub.id = '11111111-0096-0001-0001-000000000001'
ON CONFLICT DO NOTHING;

INSERT INTO question_paper_submission_answers (
    id, tenant_id, submission_id, item_id, student_answer, marks_awarded, is_correct, teacher_feedback
)
SELECT
    '11111111-0097-0001-0001-000000000002',
    '11111111-1111-1111-1111-111111111111',
    sub.id,
    '11111111-0095-0001-0001-000000000002',
    'True',
    1.00,
    TRUE,
    NULL
FROM question_paper_submissions sub WHERE sub.id = '11111111-0096-0001-0001-000000000001'
ON CONFLICT DO NOTHING;

INSERT INTO question_paper_submission_answers (
    id, tenant_id, submission_id, item_id, student_answer, marks_awarded, is_correct, teacher_feedback
)
SELECT
    '11111111-0097-0001-0001-000000000003',
    '11111111-1111-1111-1111-111111111111',
    sub.id,
    '11111111-0095-0001-0001-000000000003',
    'Force equals mass times acceleration (F = ma). Unit is Newton.',
    3.50,
    TRUE,
    'Good concise answer; mention rate of change of momentum for full marks.'
FROM question_paper_submissions sub WHERE sub.id = '11111111-0096-0001-0001-000000000001'
ON CONFLICT DO NOTHING;

-- Second sample paper (unattempted by student@nalanda.edu.in so interactive quiz can be tried immediately)
INSERT INTO question_papers (
    id, tenant_id, class_id, created_by_user_id, subject_name, title,
    instructions, source_file_name, source_mime_type, duration_minutes, total_marks,
    status, quiz_enabled, show_answers_to_students, published_at
)
SELECT
    '11111111-0094-0001-0001-000000000002',
    '11111111-1111-1111-1111-111111111111',
    en.class_id,
    tch.id,
    'Mathematics',
    'Quadratic Equations — Quick Practice Quiz',
    'Attempt all questions cleanly. Objective items auto-grade immediately on submission.',
    'quadratic-equations-worksheet.docx',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    15,
    3,
    'PUBLISHED',
    TRUE,
    FALSE,
    NOW()
FROM student_enrollments en
JOIN users stu ON stu.id = en.student_user_id AND stu.email = 'student@nalanda.edu.in'
JOIN users tch ON tch.email = 'teacher@nalanda.edu.in'
LIMIT 1
ON CONFLICT DO NOTHING;

INSERT INTO question_paper_items (
    id, tenant_id, paper_id, sort_order, question_type, difficulty, marks,
    question_text, options_json, answer_key, explanation, approved
)
SELECT
    '11111111-0095-0001-0002-000000000001',
    '11111111-1111-1111-1111-111111111111',
    qp.id,
    1,
    'MCQ',
    'EASY',
    1,
    'What is the discriminant of the quadratic equation ax² + bx + c = 0?',
    '["b² - 4ac","b² + 4ac","4ac - b²","2a - b"]',
    'b² - 4ac',
    'The discriminant D = b² - 4ac determines the nature of roots.',
    TRUE
FROM question_papers qp WHERE qp.id = '11111111-0094-0001-0001-000000000002'
ON CONFLICT DO NOTHING;

INSERT INTO question_paper_items (
    id, tenant_id, paper_id, sort_order, question_type, difficulty, marks,
    question_text, options_json, answer_key, explanation, approved
)
SELECT
    '11111111-0095-0001-0002-000000000002',
    '11111111-1111-1111-1111-111111111111',
    qp.id,
    2,
    'FILL_BLANK',
    'MEDIUM',
    1,
    'If the discriminant D = 0, then the quadratic equation has two ______ real roots.',
    NULL,
    'equal',
    'When D = 0, both roots equal -b / (2a).',
    TRUE
FROM question_papers qp WHERE qp.id = '11111111-0094-0001-0001-000000000002'
ON CONFLICT DO NOTHING;

INSERT INTO question_paper_items (
    id, tenant_id, paper_id, sort_order, question_type, difficulty, marks,
    question_text, options_json, answer_key, explanation, approved
)
SELECT
    '11111111-0095-0001-0002-000000000003',
    '11111111-1111-1111-1111-111111111111',
    qp.id,
    3,
    'TRUE_FALSE',
    'EASY',
    1,
    'The equation x² - 5x + 6 = 0 has roots 2 and 3.',
    '["True","False"]',
    'True',
    '(x - 2)(x - 3) = 0 gives x = 2 or x = 3.',
    TRUE
FROM question_papers qp WHERE qp.id = '11111111-0094-0001-0001-000000000002'
ON CONFLICT DO NOTHING;
