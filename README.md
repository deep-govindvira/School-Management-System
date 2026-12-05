# Multi-Tenant School Management System (EduCloud)

Production-ready, multi-tenant School Management System built with **React + TypeScript (Vite)**, **Java 25 + Spring Boot 4**, **PostgreSQL 17 (Row-Level Security)**, **Valkey 8**, and **AWS** (emulated locally with **Floci**).

---

## Architecture Highlights
- **Multi-Tenancy:** Pool-first shared PostgreSQL schema with database-kernel **Row-Level Security (`FORCE ROW LEVEL SECURITY`)** enforced via `app.current_tenant_id`, bound per request using Java 25 `ScopedValue` (`TenantContext`) and `TenantAwareDataSource`.
- **Modular Monolith + Async Worker:** Spring Boot 4.0+ with Java 25 Virtual Threads (`spring.threads.virtual.enabled=true`). Heavy/async jobs (Report Card PDF rendering via PDFBox → S3, SES email fan-out via SNS → SQS) run in the `worker` profile.
- **Security & Auth:** Amazon Cognito User Pools (`cognito-idp`) OIDC JWT verification, hybrid RBAC (`role_permissions`) + relationship ABAC (Teacher section allocations, Parent linked students), S3 presigned URLs scoped strictly to `tenants/{tenantId}/...`, and HMAC-verified payment webhooks backed by Secrets Manager.
- **Local AWS Emulation (Floci):** Uses the unmodified `floci/floci:latest` service on port `4566` with `FLOCI_STORAGE_MODE: hybrid`.

---

## Quick Start (Local Development with Floci)

### 1. Ensure Floci is Running on `http://localhost:4566`
If Floci is not already running, start it with the unmodified compose file:
```bash
docker compose -f docker-compose.floci.yml up -d
```

### 2. Bootstrap Local AWS Resources in Floci
Provisions S3 buckets (`sms-documents-local`, `sms-report-cards-local`), SQS queues + DLQs, SNS topic + SQS subscription, EventBridge bus, SES verified identity, KMS key, Secrets Manager secret, SSM parameters, Cognito User Pool/Client, and demo users:
```bash
./scripts/bootstrap-floci.sh
```
This writes `COGNITO_USER_POOL_ID` and `COGNITO_CLIENT_ID` into `.env`.

### 3. Start PostgreSQL, Valkey, Backend API & Async Worker
```bash
docker compose --env-file .env up -d --build
```
- **API:** `http://localhost:8080`
- **Worker:** Running SQS listeners for `sms-notifications-queue` and `sms-report-cards-queue`
- **PostgreSQL:** `localhost:5432` (`sms_db`)
- **Adminer (DB UI):** `http://localhost:8082` (System: `PostgreSQL`, Server: `postgres`, Username: `sms_migrator`, Password: `sms_local_password`, Database: `sms_db`)
- **Valkey:** `localhost:6379`

### 4. Start the React + TypeScript Frontend
```bash
cd frontend
npm install
npm run dev
```
Open **http://localhost:5173** and sign in with any of the seeded demo users across the 8 roles (password: `Password123!`):
- `platform` tenant (`SUPER_ADMIN`): `superadmin@educloud.local`
- `greenwood` tenant: `admin@greenwood.edu` (`SCHOOL_ADMIN`), `principal@greenwood.edu` (`PRINCIPAL`), `teacher@greenwood.edu` (`TEACHER`), `accountant@greenwood.edu` (`ACCOUNTANT`), `parent@greenwood.edu` (`PARENT`), `student@greenwood.edu` (`STUDENT`), `librarian@greenwood.edu` (`LIBRARIAN`)
- `riverside` tenant: `principal@riverside.edu` (`PRINCIPAL`)
