# VidyaSetu Local Setup, Demo Accounts & Testing Guide

---

## 1. Prerequisites

- Docker & Docker Compose
- Node.js 20+ & npm (for running the Vite frontend locally)
- AWS CLI v2 (used by `scripts/bootstrap-floci.sh` to seed Floci Cognito)
- Optional: a **Google Gemini API key** for the AI Assistant (`POST /api/v1/ai/ask`), inline drafting copilots, and AI Question Paper generation

---

## 2. Environment Variables (`.env`)

`.env` is gitignored via `.gitignore` and automatically imported by [application.yml](file:///Users/dhiraj/Desktop/deep/github/school-management-system/backend/src/main/resources/application.yml) (`spring.config.import: optional:file:.env[.properties],optional:file:../.env[.properties]`) even when running the backend locally outside Docker:

```env
COGNITO_USER_POOL_ID=us-east-1_xxxxxxxx
COGNITO_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx
AWS_ENDPOINT_URL=http://localhost:4566
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_CHAT_MODEL=gemini-3.5-flash-lite
```

Optional overrides in `docker-compose.yml` / `application.yml`:
- `GEMINI_CHAT_MODEL` (default `gemini-flash-latest`; automatically falls back across `gemini-3.5-flash-lite`, `gemini-flash-lite-latest`, `gemini-flash-latest`, and `gemini-3.5-flash` on `404`/`503`/`429`)
- `AI_RATE_LIMIT_PER_HOUR` (default `30` requests/hour per user)

---

## 3. Running Locally Step by Step

### Step 1 — Start Floci (Local AWS Cognito Emulator)
```bash
docker compose -f docker-compose.floci.yml up -d
```

### Step 2 — Provision Cognito Pool & Seeded Users in Floci
```bash
./scripts/bootstrap-floci.sh
```
This creates `sms-local-pool`, `sms-web-client`, seeds all 10 initial login users (with `custom:tenant_id` claims), and writes `COGNITO_USER_POOL_ID`, `COGNITO_CLIENT_ID`, and `AWS_ENDPOINT_URL` into `.env`.

### Step 3 — Start PostgreSQL, Valkey 8, Spring Boot Backend & Adminer
```bash
docker compose up -d --build
```
Services exposed:
- **Backend API:** `http://localhost:8080`
- **PostgreSQL 17:** `localhost:5432` (`sms_db`)
- **Valkey 8:** `localhost:6379`
- **Adminer DB UI:** `http://localhost:8082`

*(If you add or edit `GEMINI_API_KEY` / `GEMINI_CHAT_MODEL` in `.env` after starting, run `docker compose up -d backend`.)*

### Step 4 — Start Frontend Dev Server
```bash
cd frontend
npm install
npm run dev
```
Open **http://localhost:5173**.

---

## 4. Seeded Demo Accounts (`Password123!` for all login accounts)

| Workspace Slug | Role | Email | Notes |
| :--- | :--- | :--- | :--- |
| `platform` | `SUPER_ADMIN` | `superadmin@vidyasetu.in` | Platform control plane |
| `nalanda` | `SCHOOL_ADMIN` | `admin@nalanda.edu.in` | Full school admin (`Nalanda Vidya Mandir`) |
| `nalanda` | `PRINCIPAL` | `principal@nalanda.edu.in` | Principal & academic leader |
| `nalanda` | `TEACHER` | `teacher@nalanda.edu.in` | Teacher (`Class X - A`, attendance, marks, question papers) |
| `nalanda` | `ACCOUNTANT` | `accountant@nalanda.edu.in` | Fee ledger & templates |
| `nalanda` | `LIBRARIAN` | `librarian@nalanda.edu.in` | Library catalog & loans |
| `nalanda` | `PARENT` | `parent@nalanda.edu.in` | Parent linked to `10A-01` (Aarav Verma) |
| `nalanda` | `STUDENT` | `student@nalanda.edu.in` | Student `10A-01` (Aarav Verma) |
| `takshashila` | `SCHOOL_ADMIN` | `admin@takshashila.edu.in` | Second tenant (`Takshashila Public School`) |
| `takshashila` | `PRINCIPAL` | `principal@takshashila.edu.in` | Principal for second tenant |

*(Migration `V10` also seeds roster students `9A-01`..`9A-04` and `10A-02`..`10A-04` in `nalanda`, plus `9A-01`..`9A-02` in `takshashila`, for populated class attendance and rosters.)*

---

## 5. Verification & Integration Tests

### Backend RLS Integration Suite (`Testcontainers`)
Tests strict PostgreSQL RLS isolation across all tenant-scoped tables, orphan-school trigger rejection, and real Flyway migrations `V1`–`V11`:

```bash
docker run --rm \
  -e TESTCONTAINERS_RYUK_DISABLED=true \
  -e TESTCONTAINERS_HOST_OVERRIDE=host.docker.internal \
  -v "$(pwd)/backend:/app" \
  -v /var/run/docker.sock:/var/run/docker.sock \
  -w /app \
  maven:3-eclipse-temurin-25 mvn -B test
```

### Frontend TypeScript & Production Build + Style Checks
```bash
find frontend/src -name "*.css"
grep -rn "style=" frontend/src/ || true
npm --prefix frontend run build
```
