# Setup & Testing Guide

## Prerequisites

- **Docker & Docker Compose** (runs PostgreSQL 17, Valkey 8, Floci local Cognito mock, Adminer, Backend container, and Maven test runner)
- **Node.js & npm** (for running the Vite frontend locally)

## 1. Environment Configuration (`.env`)

Spring Boot automatically imports `.env` / `../.env` (`spring.config.import: optional:file:.env[.properties],optional:file:../.env[.properties]` in [application.yml](file:///Users/dhiraj/Desktop/deep/github/school-management-system/backend/src/main/resources/application.yml)). Set your values in the root `.env`:

```dotenv
COGNITO_USER_POOL_ID=<pool-id-from-bootstrap-floci>
COGNITO_CLIENT_ID=<client-id-from-bootstrap-floci>
GEMINI_API_KEY=<your-google-gemini-api-key>
GEMINI_CHAT_MODEL=gemini-flash-latest
```

## 2. Start Infrastructure & Bootstrap Cognito

1. Start local AWS Cognito emulator (Floci on `:4566`):
   ```bash
   docker compose -f docker-compose.floci.yml up -d
   ```
2. Start PostgreSQL 17 (`:5432`), Valkey 8 (`:6379`), and Adminer (`:8082`):
   ```bash
   docker compose up -d postgres valkey adminer
   ```
3. Provision the local Cognito user pool, app client, and seeded users (`Password123!` for all demo accounts):
   ```bash
   ./scripts/bootstrap-floci.sh
   ```
   Copy the output `COGNITO_USER_POOL_ID` and `COGNITO_CLIENT_ID` into `.env`, then start the backend container:
   ```bash
   docker compose up -d --build backend
   ```

## 3. Start the Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## 4. Seeded Demo Accounts (Password: `Password123!`)

- **Platform Super Admin:** `superadmin@vidyasetu.in`
- **Nalanda Public School (`nalanda`):** `admin@nalanda.edu.in`, `principal@nalanda.edu.in`, `teacher@nalanda.edu.in`, `accountant@nalanda.edu.in`, `librarian@nalanda.edu.in`, `parent@nalanda.edu.in`, `student@nalanda.edu.in`
- **Takshashila Academy (`takshashila`):** `admin@takshashila.edu.in`, `principal@takshashila.edu.in`

## 5. Running Automated Tests

All backend integration tests use **Testcontainers (`pgvector/pgvector:pg17`)**:

- **`TenantIsolationRlsTest`** (`3` tests): Verifies PostgreSQL `FORCE ROW LEVEL SECURITY` across all 24 tenant tables, empty reads when unbound, and the school-admin presence trigger.
- **`McpIntegrationTest`** (`5` tests): Verifies unauthenticated `401` rejection on `/mcp`, end-to-end `/api/v1/ai/ask` execution over MCP HTTP, per-role tool filtering & cross-tenant isolation via external `McpSyncClient`, pre-LLM cross-school query blocking, and client/server enforcement preventing disallowed tool calls.

Run the test suite with Java 25 inside Docker:

```bash
docker run --rm \
  -v /var/run/docker.sock:/var/run/docker.sock \
  -v ~/.m2:/root/.m2 \
  -v "$(pwd)/backend:/app" \
  -w /app \
  -e TESTCONTAINERS_HOST_OVERRIDE=host.docker.internal \
  maven:3-eclipse-temurin-25 \
  mvn -B test
```

Verify the frontend TypeScript & Vite production build:

```bash
cd frontend && npm run build
```
