# VidyaSetu — Multi-Tenant School Management System Architecture

VidyaSetu (`school-management-system`) is a multi-tenant SaaS School Management System built with **Java 25 + Spring Boot 4.0.5**, **React 19 + TypeScript 5.7 (Vite 6.1 + Bootstrap 5.3.9)**, **PostgreSQL 17 + `pgvector` (Row-Level Security)**, **Valkey 8**, **AWS Cognito (emulated locally via Floci)**, and **Google Gemini AI**.

---

## 1. Technology Stack (Current Codebase)

| Layer | Technology / Library | Purpose |
| :--- | :--- | :--- |
| **Backend** | Java 25 (Virtual Threads & `ScopedValue`), Spring Boot 4.0.5 | Modular REST API (`com.sms.*`), Jackson 3 JSON, Spring Data JPA, Validation, Actuator |
| **Security & Auth** | Spring Security OAuth2 Resource Server + AWS SDK `cognitoidentityprovider` `2.41.18` | Cognito JWT signature verification (JWKS), password/refresh auth, user provisioning |
| **Database & Vectors** | PostgreSQL 17 (`pgvector/pgvector:pg17`), Flyway (`V1`–`V10`) | Shared schema with `FORCE ROW LEVEL SECURITY` (`sms_app` `NOBYPASSRLS`) and 768d HNSW vector index |
| **Cache & Rate Limiting** | Valkey 8 (`valkey/valkey:8-alpine`) via `StringRedisTemplate` | Tenant slug lookup cache, AI embedding query cache, per-user AI hourly quota enforcement |
| **AI & Document Parsing** | Gemini REST API (`gemini-2.5-flash`, `gemini-embedding-001`), Apache POI `5.4.0` (`poi-ooxml`, `poi-scratchpad`) | Hybrid pgvector RAG assistant, role-scoped tool calling, drafting copilots, multimodal `.pdf`/image/`.doc`/`.docx`/text Q&A generation |
| **Frontend** | React `19.0.0`, TypeScript `5.7.3`, Vite `6.4.6`, Bootstrap `5.3.9`, Bootstrap Icons `1.13.2` | 21 feature modules, hash routing (`#dashboard` .. `#audit`), zero custom `.css` files, zero inline `style=` props |
| **Local Cloud Emulator** | Floci (`floci/floci:latest` on port `4566`) | Local Cognito User Pool (`sms-local-pool`) & App Client (`sms-web-client`) |
| **Container Runtime & Tests** | Docker Compose, JUnit + Testcontainers (`TenantIsolationRlsTest`), Adminer | Multi-service orchestration and real PostgreSQL RLS integration testing |

---

## 2. System Component Architecture

```mermaid
flowchart TB
    User["School Users & Platform Super Admin<br/>React 19 + TypeScript + Bootstrap 5 SPA (:5173)"]

    subgraph Backend["Spring Boot 4.0.5 API (:8080 · Java 25 Virtual Threads)"]
        Sec["SecurityConfig & TenantContextFilter<br/>OAuth2 JWT Verify · X-Tenant-Slug Check · ScopedValue"]
        Mod["Domain Modules<br/>platform · identity · classes · enrollments · timetable<br/>attendance · leaves · exams · papers · assignments<br/>remarks · fees · library · catalog · events · notices · tickets · audit"]
        AI["AI & RAG Package (com.sms.ai)<br/>AiAssistantService · KnowledgeChunkService<br/>GeminiClient · AiRateLimiter"]
        POI["DocumentTextExtractor<br/>Apache POI (.doc/.docx) · Base64 PDF/Images · Text"]
        DS["TenantAwareDataSourcePostProcessor<br/>SELECT set_config('app.current_tenant_id', ?, false)"]
    end

    Floci["Floci Cognito IDP (:4566)<br/>JWKS · Login/Refresh · User Directory"]
    Valkey["Valkey 8 (:6379)<br/>Tenant Cache · AI Rate Limit (30/hr)"]
    PG["PostgreSQL 17 + pgvector (:5432)<br/>22 RLS-Protected Tables · HNSW vector(768)<br/>sms_app (NOBYPASSRLS)"]
    Gemini["Google Gemini API<br/>gemini-2.5-flash · gemini-embedding-001"]

    User -->|"/api/v1/** + Bearer JWT + X-Tenant-Slug"| Sec
    Sec --> Mod
    Sec --> AI
    Mod --> AI
    Mod --> POI
    POI --> Gemini
    AI --> Gemini
    Sec -->|"Auth / JWKS"| Floci
    Mod -->|"User Provisioning"| Floci
    Sec --> Valkey
    AI --> Valkey
    Mod --> DS --> PG
    AI --> DS
```

---

## 3. Multi-Tenant Security & Cross-School Isolation

Cross-school access (for example, a `SCHOOL_ADMIN` from `nalanda` attempting to call `takshashila` or platform endpoints) is blocked at three layers:

1. **JWT Tenant Claim & Header Verification (`TenantContextFilter` in `SecurityConfig.java`):**
   - Users created through `CognitoDirectoryService` carry an immutable `custom:tenant_id` attribute in their signed JWT.
   - `resolveTenantId(...)` reads `custom:tenant_id` from the JWT first. If `X-Tenant-Slug` does not match that `tenantId`, the filter immediately returns **HTTP `403 Forbidden` (`"Tenant header mismatch"`)**.
   - Actors are loaded inside `ScopedValue.where(TenantContext.TENANT_ID, tenantId)`. If the user is not active/provisioned in that tenant, access fails with **HTTP `403 Forbidden`**.
2. **Role-Based Method Security (`@PreAuthorize`):**
   - Platform endpoints (`/api/v1/platform/**`) require `hasRole('SUPER_ADMIN')`, blocking any `SCHOOL_ADMIN`.
   - School modules enforce fine-grained role checks across `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `ACCOUNTANT`, `LIBRARIAN`, `PARENT`, and `STUDENT`.
   - Record-level RBAC/ABAC additionally scopes `STUDENT` and `PARENT` users strictly to their own/linked `enrollmentId` and `classId`.
3. **Database-Kernel Row-Level Security (`TenantAwareDataSourcePostProcessor` + PostgreSQL RLS):**
   - On every borrowed connection from the pool, `TenantAwareDataSource` executes `SELECT set_config('app.current_tenant_id', ?, false)` and runs `RESET app.current_tenant_id` on `close()`.
   - Runtime queries execute as role `sms_app` (`NOBYPASSRLS`). Every tenant-scoped table enforces `FORCE ROW LEVEL SECURITY`:
     `tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid`.
   - Even if a valid user sends another school's resource UUID, PostgreSQL returns `0` rows (`404 Not Found` or `[]`).

---

## 4. AI Assistant, pgvector RAG & Auto-Indexing Flow

- **Knowledge Base (`ai_knowledge_chunks`):** Stores `768`-dimensional embeddings (`gemini-embedding-001`) indexed with `vector_cosine_ops` HNSW (`m = 16`, `ef_construction = 64`).
- **Automatic Sync Hooks:** Creating, updating, or deleting school **Notices**, **Calendar Events**, **Library Books**, **Assignments**, **Fee Templates**, or **Published Question Papers** automatically upserts or deletes their corresponding `ai_knowledge_chunks` entry; admins/principals can also upload `CUSTOM_DOC` policies and run `/api/v1/ai/knowledge/reindex`.
- **Hybrid Retrieval + Visibility Filtering:** `KnowledgeChunkService.searchRelevantChunks(...)` combines pgvector cosine similarity with keyword scoring and filters chunks by `class_id` and `NOTICE` `audience` (`ALL`, `STAFF`, `PARENTS_STUDENTS`) so students/parents never see `STAFF`-only notices or other classes' homework.
- **Role-Scoped Live Tool Calling:** `AiAssistantService` exposes Gemini function declarations strictly permitted for the signed-in actor (for example, leaders get KPI/pending-leave tools, teachers get timetable/class summaries, and students/parents get only their own fee ledger, attendance, marks, and timetable tools).
- **Rate Limiting:** `AiRateLimiter` tracks `sms:ai:ratelimit:<tenantId>:<userId>` in Valkey (`30` requests/hour default via `AI_RATE_LIMIT_PER_HOUR`), returning HTTP `503 Service Unavailable` when exceeded.

---

## 5. AI Question Paper & Interactive Quiz Pipeline

```mermaid
sequenceDiagram
    autonumber
    actor Teacher
    actor Student
    participant UI as QuestionPapersPage (React)
    participant API as QuestionPaperController / Service
    participant Ext as DocumentTextExtractor (POI / Base64)
    participant LLM as Gemini 2.5 Flash (JSON Schema)
    participant DB as PostgreSQL (RLS)

    Teacher->>UI: Upload Image/PDF/DOC/DOCX/TXT + Type/Count Settings
    UI->>API: POST /api/v1/school/question-papers/generate (multipart/form-data)
    API->>Ext: Extract .doc/.docx/text or Base64 Image/PDF inlineData
    Ext-->>API: Normalized Gemini Content Parts
    API->>LLM: generateJsonWithParts(systemPrompt, parts, paperSchema)
    LLM-->>API: Structured JSON (MCQ, TRUE_FALSE, FILL_BLANK, SHORT/LONG)
    API->>DB: Save question_papers (DRAFT) + items (approved=false)
    Teacher->>UI: Modify Wording/Marks/Options, Approve Items & Publish
    API->>DB: Set status='PUBLISHED' + sync QUESTION_PAPER RAG chunk
    Student->>UI: Open Paper (answerKey hidden) -> Print OR Submit Interactive Quiz
    API->>DB: Auto-grade Objective Items (+ AI Pre-Check on Subjective)
    Teacher->>UI: Review Submission, Adjust Marks/Feedback -> status='REVIEWED'
```
