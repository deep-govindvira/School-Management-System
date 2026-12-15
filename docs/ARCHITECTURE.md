# VidyaSetu — Multi-Tenant School Management System Architecture

VidyaSetu (`school-management-system`) is a multi-tenant SaaS School Management System built with **Java 25 + Spring Boot 4.0.5**, **React 19 + TypeScript 5.7 (Vite 6 + Bootstrap 5.3.9)**, **PostgreSQL 17 (Row-Level Security)**, **Valkey 8**, **AWS Cognito (emulated locally via Floci)**, and **Google Gemini AI (direct live tool calling & multimodal Q&A generation)**.

---

## 1. Technology Stack (Current Codebase)

| Layer | Technology / Library | Purpose |
| :--- | :--- | :--- |
| **Backend** | Java 25 (Virtual Threads & `ScopedValue`), Spring Boot 4.0.5 | Modular REST API (`com.sms.*`), Jackson 3 JSON, Spring Data JPA, Validation, Actuator |
| **Security & Auth** | Spring Security OAuth2 Resource Server + AWS SDK `cognitoidentityprovider` `2.41.18` | Cognito JWT verification (JWKS), login/refresh, user & password provisioning |
| **Database** | PostgreSQL 17 (`pgvector/pgvector:pg17` image), Flyway (`V1`–`V11`) | Shared schema with `24` active `FORCE ROW LEVEL SECURITY` tables (`sms_app` `NOBYPASSRLS`) + `tenants` |
| **Cache & Rate Limiting** | Valkey 8 (`valkey/valkey:8-alpine`) via `StringRedisTemplate` | Tenant slug lookup cache & per-user hourly AI rate limiting |
| **AI & Document Parsing** | Gemini REST API (`gemini-flash-latest` + auto retry/fallback across `gemini-3.5-flash-lite`, `gemini-flash-lite-latest`, `gemini-flash-latest`, `gemini-3.5-flash`), Apache POI `5.4.0` (`poi-ooxml`, `poi-scratchpad`) | Live role-scoped function calling, drafting copilots, and multimodal `.pdf`/image/`.doc`/`.docx`/text Q&A generation |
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
        AI["AI Package (com.sms.ai)<br/>AiAssistantService (12 Live Tools)<br/>GeminiClient (Retry + Fallback) · AiRateLimiter"]
        POI["DocumentTextExtractor<br/>Apache POI (.doc/.docx) · Base64 PDF/Images · Text"]
        DS["TenantAwareDataSourcePostProcessor<br/>SELECT set_config('app.current_tenant_id', ?, false)"]
    end

    Floci["Floci Cognito IDP (:4566)<br/>JWKS · Login/Refresh · User Directory"]
    Valkey["Valkey 8 (:6379)<br/>Tenant Cache · AI Rate Limit (30/hr)"]
    PG["PostgreSQL 17 (:5432)<br/>24 RLS-Protected Tables · tenants Control Table<br/>sms_app (NOBYPASSRLS)"]
    Gemini["Google Gemini API<br/>generateContent · Function Calling · JSON Schema"]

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
   - Runtime queries execute as role `sms_app` (`NOBYPASSRLS`). All 24 tenant-scoped tables enforce `FORCE ROW LEVEL SECURITY`:
     `tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid`.
   - Even if a valid user sends another school's resource UUID, PostgreSQL returns `0` rows (`404 Not Found` or `[]`).

---

## 4. Gemini AI Assistant (Direct Live Tool Calling — No RAG)

Rather than maintaining vector embeddings (`ai_knowledge_chunks` was dropped in `V11`), `AiAssistantService` queries live school services through **12 role-scoped Gemini function declarations**:

- **General & Operations (`!SUPER_ADMIN`):** `get_school_overview_kpis`, `get_notices` (audience-filtered), `get_calendar_events`, `get_library_catalog`, `get_subjects_and_fee_heads`, `get_open_tickets`.
- **Finance Roles (`ACCOUNTANT`, `SCHOOL_ADMIN`, `PRINCIPAL`, `PARENT`, `STUDENT`):** `get_fee_ledger`.
- **Academic Roles (`SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `PARENT`, `STUDENT`):** `get_report_cards`, `get_timetable`, `get_homework_assignments`, `get_question_papers`.
- **Student / Parent Only:** `get_attendance_summary`.

Every tool call executes inside the authenticated caller's `TenantContext`, `@PreAuthorize`/service scoping, and PostgreSQL RLS session. `GeminiClient` handles transient `503`/`429` spikes with retry and automatic fallback across `gemini-3.5-flash-lite` → `gemini-flash-lite-latest` → `gemini-flash-latest` → `gemini-3.5-flash` (skipping cached `404` deprecated models). `AiRateLimiter` tracks `sms:ai:ratelimit:<tenantId>:<userId>` in Valkey (`30` req/hr default).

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
    participant LLM as Gemini API (JSON Schema + Fallback)
    participant DB as PostgreSQL (RLS)

    Teacher->>UI: Upload Image/PDF/DOC/DOCX/TXT + Type/Count Settings
    UI->>API: POST /api/v1/school/question-papers/generate (multipart/form-data)
    API->>Ext: Extract .doc/.docx/text or Base64 Image/PDF inlineData
    Ext-->>API: Normalized Gemini Content Parts
    API->>LLM: generateJsonWithParts(systemPrompt, parts, paperSchema)
    LLM-->>API: Structured JSON (MCQ, TRUE_FALSE, FILL_BLANK, SHORT/LONG)
    API->>DB: Save question_papers (DRAFT) + items (approved=false)
    Teacher->>UI: Modify Wording/Marks/Options, Approve Items & Publish
    API->>DB: Set status='PUBLISHED'
    Student->>UI: Open Paper (answerKey hidden) -> Print OR Submit Interactive Quiz
    API->>DB: Auto-grade Objective Items (+ AI Pre-Check on Subjective)
    Teacher->>UI: Review Submission, Adjust Marks/Feedback -> status='REVIEWED'
```
