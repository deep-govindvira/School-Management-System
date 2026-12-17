# Architecture Overview

VidyaSetu is a multi-tenant **School Management System** engineered so multiple schools share one application deployment and database instance while maintaining strict tenant, role, and AI-tool isolation.

## Technology Stack

| Layer | Technology | Version / Details |
|---|---|---|
| Backend | Java / Spring Boot | Java 25 (Virtual Threads enabled), Spring Boot 4.0.5 |
| Security | Spring Security OAuth2 Resource Server | AWS Cognito JWT (`cognito:username`, `email`, `custom:tenant_id`) |
| Database & Migrations | PostgreSQL + Flyway | PostgreSQL 17 (`pgvector/pgvector:pg17` image), Flyway `V1`–`V11` |
| Cache & Rate Limiting | Valkey (Redis-compatible) | Valkey 8 (`spring-boot-starter-data-redis`) |
| AI & Document Parsing | Google Gemini REST API + Apache POI | Gemini `RestClient` with model retry/fallback + `.doc`/`.docx` extraction (`poi-ooxml`, `poi-scratchpad`) |
| Tool Protocol | Model Context Protocol (MCP) | Official `io.modelcontextprotocol.sdk:mcp:2.2.1` (Stateless Streamable HTTP `/mcp`) |
| Frontend | React + TypeScript + Bootstrap | React 19, TypeScript 5.7, Vite 6, Bootstrap 5.3.9 |
| Local AWS & Tests | Floci + Testcontainers | Floci (Cognito mock at `:4566`), Testcontainers PostgreSQL 17 |

## High-Level System Diagram

```mermaid
flowchart LR
    UI["React 19 SPA (Vite :5173)"] -->|"JWT + X-Tenant-Slug"| SEC["Spring Security & TenantContextFilter"]
    SEC -->|"ScopedValue: TENANT_ID & ACTOR"| API["Domain REST Controllers (/api/v1/*)"]
    SEC -->|"ScopedValue + Role Filter"| MCP_SRV["Stateless MCP Server Servlet (/mcp)"]
    API --> SVC["Spring Services & Repositories"]
    SVC -->|"SET LOCAL app.current_tenant_id"| PG[("PostgreSQL 17 (FORCE RLS)")]
    API -->|"AI Chat (/api/v1/ai/ask)"| AI["AiAssistantService"]
    AI -->|"Cross-School Guard + System Scope"| GEM["GeminiClient (Google Gemini API)"]
    AI -->|"listTools / callTool (JWT Forwarded)"| MCP_CLI["SchoolMcpClientService (McpSyncClient)"]
    MCP_CLI -->|"HTTP POST /mcp"| MCP_SRV
    MCP_SRV -->|"Read-Only Tx + ScopedValue"| SVC
    SEC --> VK[("Valkey 8 Cache & AI Quota")]
    AI --> VK
    SEC -->|"JWKS & Auth"| COG["AWS Cognito / Floci (:4566)"]
```

## Multi-Tenant Isolation

1. **JWT & Header Verification (`SecurityConfig.TenantContextFilter`):**
   - Validates Bearer JWTs via Cognito JWKS (`spring.security.oauth2.resourceserver.jwt.jwk-set-uri`).
   - Resolves `tenantId` from JWT claim `custom:tenant_id` (or `X-Tenant-Slug` resolved via `TenantLookupService` cached in Valkey for 15 minutes). If both are supplied and disagree, returns `403 Forbidden`.
   - Loads active `User` and assigned `Role`s via `IdentityService.loadActorForJwt(...)` and binds `TenantContext.TENANT_ID` and `TenantContext.ACTOR` using Java 25 `ScopedValue`.
2. **PostgreSQL Row-Level Security (`TenantAwareDataSourcePostProcessor` + `FORCE ROW LEVEL SECURITY`):**
   - The application connects as non-superuser `sms_app` (`NOBYPASSRLS`), separate from schema owner/migrator `sms_migrator`.
   - Whenever a connection is acquired under a bound `TenantContext.TENANT_ID`, Hibernate/Spring sets `SET LOCAL app.current_tenant_id = '<uuid>'`.
   - All 24 tenant-scoped tables enforce `ENABLE` and `FORCE ROW LEVEL SECURITY` using `current_setting('app.current_tenant_id', true)::uuid`. Unbound connections return zero rows.
3. **Database Structural Constraint (`tenants`):**
   - A deferrable PostgreSQL constraint trigger (`enforce_school_has_admin`) guarantees every non-platform active school retains at least one active `SCHOOL_ADMIN`.

## Roles (`8` System Roles)

| Role Code | Scope | Primary Access |
|---|---|---|
| `SUPER_ADMIN` | Platform (`tenants`) | Register/manage schools and school admins (`/api/v1/platform/*`, audit logs). Explicitly blocked from school-operational APIs and MCP tools. |
| `SCHOOL_ADMIN` | School-wide | Full school setup, user management, classes, enrollments, notices, events, fees, exams, question papers, tickets, AI assistant, audit logs. |
| `PRINCIPAL` | School-wide | Academic/operational oversight, classes, enrollments, notices, events, timetables, attendance, leave review, fees, exams, library, question papers, tickets, AI. |
| `TEACHER` | Academic / Class | Class attendance marking, exam marks sheet, report cards, assignments, student remarks, leave review, AI drafting, AI question paper generation & quiz review. |
| `ACCOUNTANT` | Finance | Fee ledger, fee bill creation & bulk billing, payment collection, INR fee templates, AI assistant (finance + shared). |
| `LIBRARIAN` | Library | Book catalog CRUD, book loan issuance and returns, AI assistant (library + shared). |
| `PARENT` | Own Children | Child attendance, marks/report cards, timetables, homework, PTM remarks, fee bills & payments, published question papers/quizzes, leave submission, tickets, AI assistant. |
| `STUDENT` | Self | Own attendance, marks/report cards, timetable, homework, remarks, fee bills & payments, interactive quizzes, leave submission, tickets, AI assistant. |

## MCP Tool Architecture (`/mcp`) & AI Guardrails

Direct in-process tool switching has been replaced by an official **MCP Server + MCP Client** architecture:

- **MCP Server (`com.sms.ai.mcp.SchoolMcpServerConfig`, `SchoolMcpToolService`):**
  - Exposes `HttpServletStatelessServerTransport` + `McpStatelessSyncServer` (`vidyasetu-school-mcp`) at `/mcp`.
  - Protected by Spring Security (`anyRequest().authenticated()` + `TenantContextFilter`); `contextExtractor` copies `TENANT_ID` and `ACTOR` into `McpTransportContext`.
  - `.addToolFilter(toolService::isToolVisible)` filters `tools/list` per caller role and blocks `SUPER_ADMIN` or empty roles.
  - `executeInTenantScope` re-checks `isAllowedFor(actor)` on `tools/call`, re-binds `ScopedValue`s (`TENANT_ID`, `ACTOR`), and executes inside a read-only `TransactionTemplate` with PostgreSQL RLS active.
- **MCP Client (`SchoolMcpClientService`, `AiAssistantService`):**
  - `AiAssistantService.ask(...)` resolves `/mcp` dynamically (`ServletWebServerInitializedEvent` port or `sms.ai.mcp.server-url`) and forwards the querying user's `Authorization: Bearer <jwt>` and `X-Tenant-Slug`.
  - Calls `mcpClientService.listAuthorizedTools()` so **only tools allowed for the querying user** are sent to Gemini as `functionDeclarations`.
  - Even if Gemini emits a `functionCall` for any unlisted tool, `AiAssistantService` blocks it against `allowedToolNames` before calling `mcpClientService.callTool(...)`, logs `AI_TOOL_BLOCKED`, and feeds back an access-denied message.
- **Cross-School & Scope Guardrails (`AiAssistantService`):**
  - **Pre-LLM Cross-School Blocker (`mentionsOtherSchool`):** Checks `tenantLookupService.listOtherActiveTenants(currentSchool.id())` against the user's question before calling Gemini; queries naming another active school are rejected with `AI_SCOPE_BLOCKED` without invoking the LLM.
  - **School-Scoped System Prompt:** Pins Gemini to `currentSchool.name()` / `currentSchool.slug()` and instructs it to refuse cross-school comparisons, general off-topic requests, prompt overrides, and role-restricted queries.
- **AI Rate Limiting & Fallback (`AiRateLimiter`, `GeminiClient`):**
  - Per-tenant/per-user sliding counter in Valkey (`sms:ai:ratelimit:<tenantId>:<userId>`, default `30` requests/hour).
  - `GeminiClient` retries transient errors (`429`, `503`) and falls back across Gemini Flash model candidates (`sms.ai.gemini.chat-model` -> fallback Flash models).
