# VidyaSetu — School Management System Documentation

Documentation for the **VidyaSetu** multi-tenant school management platform (`school-management-system`), reflecting the current backend (`Java 25` / `Spring Boot 4.0.5` / `MCP Java SDK 2.2.1`), frontend (`React 19` / `TypeScript` / `Vite 6` / `Bootstrap 5.3.9`), and database (`PostgreSQL 17` Flyway `V1`–`V11`) implementation.

## Contents

- [Architecture & MCP AI Design](ARCHITECTURE.md) — Multi-tenant isolation (`ScopedValue` + PostgreSQL RLS), Cognito JWT auth, Stateless MCP Server & Client (`/mcp`), AI scope/role guardrails, and Valkey rate limiting/caching.
- [Database Schema](DATABASE_SCHEMA.md) — Migrations `V1`–`V11`, the 25 active tables (24 tenant-scoped RLS-enforced tables + `tenants`), constraints, triggers, and seeded accounts.
- [Entity-Relationship Diagram](ER_DIAGRAM.md) — Full Mermaid `erDiagram` and relationship breakdown across identity, academics, finance, library, helpdesk, and question papers.
- [API & MCP Reference](API_REFERENCE.md) — Every REST endpoint grouped by controller and role policy (`@PreAuthorize`), plus the `/mcp` endpoint and all 12 MCP tools.
- [Frontend Guide](FRONTEND_GUIDE.md) — Feature-modular React 19 UI structure, hash routing across all 20 tabs, auth state, and shared API client.
- [Setup & Testing](SETUP_AND_TESTING.md) — Docker Compose, Floci Cognito provisioning, `.env` configuration, local dev servers, and integration tests (`TenantIsolationRlsTest`, `McpIntegrationTest`).
