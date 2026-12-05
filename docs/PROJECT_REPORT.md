# EDUCLOUD — MULTI-TENANT SCHOOL MANAGEMENT SYSTEM

**Comprehensive Project Documentation & Technical Report**

- **Project Name:** EduCloud — Multi-Tenant School Management System (`school-management-system`)
- **Frontend Stack:** React 19, TypeScript 5.7, Vite 6.1, Lucide React
- **Backend Stack:** Java 25 (Virtual Threads), Spring Boot 4.0.5, Spring Data JPA, Spring Security (OAuth2 Resource Server), Apache PDFBox 3.0.4
- **Database & Cache:** PostgreSQL 17 (Row-Level Security, Flyway `V1`–`V8`), Valkey 8
- **Cloud & Messaging:** Amazon Cognito, S3, SQS (+ DLQ), SNS, SES, KMS, Secrets Manager, SSM Parameter Store (emulated locally via Floci), Docker Compose
- **Architecture Pattern:** Layered Monolith (`Controller → Service → Repository`) + Asynchronous Worker Profile

---

## TABLE OF CONTENTS

| Section | Title | Page No. |
| :--- | :--- | :---: |
| — | **ABSTRACT** | i |
| — | **LIST OF FIGURES** | i |
| — | **LIST OF TABLES** | i |
| — | **ABBREVIATIONS** | ii |
| **1.** | **INTRODUCTION** | **1** |
| 1.1 | Project Details | 1 |
| 1.2 | Purpose | 1 |
| 1.3 | Scope | 1 |
| 1.4 | Objective | 1 |
| 1.5 | Technologies | 2 |
| 1.5.1 | React 19 & TypeScript (Vite) – Frontend Framework | 2 |
| 1.5.2 | Java 25 & Spring Boot 4 – Backend Framework | 2 |
| 1.5.3 | PostgreSQL 17 (RLS) & Valkey 8 – Database & Cache Services | 2 |
| 1.5.4 | AWS Services (Floci) & Docker Compose – Cloud & Deployment Platform | 2 |
| **2.** | **PROJECT MANAGEMENT** | **3** |
| 2.1 | Feasibility Study | 3 |
| 2.1.1 | Technical Feasibility | 3 |
| 2.1.2 | Time Schedule Feasibility | 3 |
| 2.1.3 | Operational Feasibility | 3 |
| 2.1.4 | Implementation Feasibility | 3 |
| 2.2 | Project Planning | 3 |
| 2.2.1 | Development Approach & Justification | 3 |
| 2.2.2 | Project Plan | 4 |
| 2.2.3 | Milestones & Deliverables | 4 |
| 2.2.4 | Roles & Responsibilities | 4 |
| 2.3 | Project Scheduling | 5 |
| **3.** | **SYSTEM REQUIREMENTS STUDY** | **6** |
| 3.1 | Study of Current System | 6 |
| 3.2 | Problems in Current System | 6 |
| 3.3 | User Characteristics | 6 |
| 3.4 | Hardware & Software Requirements | 6 |
| 3.4.1 | Development Environment | 6 |
| 3.4.2 | User Environment | 7 |
| 3.5 | Constraints | 7 |
| 3.5.1 | Regulatory Policies | 7 |
| 3.5.2 | Hardware Limitations | 7 |
| 3.5.3 | Interfaces with Other Applications | 7 |
| 3.5.4 | Security & Data Protection | 7 |
| 3.6 | Assumptions & Dependencies | 8 |
| **4.** | **SYSTEM ANALYSIS** | **9** |
| 4.1 | Requirements of New System | 9 |
| 4.1.1 | User Requirements | 9 |
| 4.1.2 | System Requirements | 9 |
| 4.2 | Features of the System | 10 |
| 4.3 | System Activity | 11 |
| 4.3.1 | Use Case Diagram | 12 |
| 4.3.2 | Activity Diagrams | 12 |
| **5.** | **SYSTEM DESIGN** | **14** |
| 5.1 | System Architecture | 14 |
| 5.1.1 | Workflow Diagram | 14 |
| 5.1.2 | Architecture Diagram | 15 |
| 5.1.3 | Deployment Diagram | 15 |
| 5.2 | Database Design | 16 |
| 5.2.1 | PostgreSQL Relational Schema & Row-Level Security Structure | 16 |
| 5.2.2 | Data Dictionary | 17 |
| **6.** | **IMPLEMENTATION PLANNING** | **19** |
| 6.1 | Implementation Environment | 19 |
| 6.1.1 | Development Environment | 19 |
| 6.1.2 | End-User Environment | 19 |
| 6.2 | Module Specifications | 19 |
| 6.2.1 | Authentication & Multi-Tenant Identity Module | 20 |
| 6.2.2 | Platform & School Setup Module | 20 |
| 6.2.3 | Academic, Timetable & Homework Module | 20 |
| 6.2.4 | Student Directory, Attendance & Leave Approvals Module | 20 |
| 6.2.5 | Gradebook & Asynchronous Report Card Module | 20 |
| 6.2.6 | Fee Collection, Invoicing & Expenses Billing Module | 21 |
| 6.2.7 | Library Books, Issuing, Returns & Fines Module | 21 |
| 6.2.8 | Communications, Audit Logs & Role Dashboards | 21 |
| **7.** | **TESTING** | **22** |
| 7.1 | Testing Plan | 22 |
| 7.1.1 | Functional Testing | 22 |
| 7.1.2 | Non-Functional Testing | 22 |
| 7.2 | Testing Strategy | 22 |
| 7.2.1 | Unit Testing | 23 |
| 7.2.2 | Integration Testing | 23 |
| 7.2.3 | System Testing | 23 |
| 7.2.4 | Performance Testing | 24 |
| 7.3 | Testing Methods | 24 |
| 7.3.1 | White-box Testing | 24 |
| 7.3.2 | Black-box Testing | 24 |
| 7.4 | Test Cases | 24 |
| **8.** | **USER MANUAL** | **26** |
| **9.** | **LIMITATIONS & FUTURE ENHANCEMENTS** | **40** |
| 9.1 | Limitations | 40 |
| 9.2 | Future Enhancements | 40 |
| **10.** | **CONCLUSION & DISCUSSION** | **41** |
| 10.1 | Conclusion | 41 |
| 10.2 | Discussion | 41 |
| — | **REFERENCES** | **42** |

---

## ABSTRACT

EduCloud is a production-grade, multi-tenant Software-as-a-Service (SaaS) **School Management System** engineered to unify academic, administrative, financial, library, and parent-student communication workflows across multiple schools on a single shared cloud platform. Traditional school administration relies heavily on fragmented spreadsheets, paper registers, and standalone desktop billing tools, leading to data silos, manual reconciliation errors, delayed report card distribution, and weak access controls.

EduCloud addresses these challenges with a strict **Controller → Service → Repository** layered backend built in **Java 25** and **Spring Boot 4.0.5** using **Spring Data JPA**, paired with a responsive **React 19 + TypeScript (Vite)** single-page application. Multi-tenancy is enforced at the database kernel level via **PostgreSQL 17 Row-Level Security (`FORCE ROW LEVEL SECURITY`)** bound dynamically per request through Java 25 `ScopedValue` (`TenantContext`) and `TenantAwareDataSource`, guaranteeing zero cross-tenant data leakage even across shared schema tables. Authentication and fine-grained authorization combine **Amazon Cognito OIDC JWT verification**, **Role-Based Access Control (RBAC)** across **eight distinct roles** (`SUPER_ADMIN`, `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `ACCOUNTANT`, `LIBRARIAN`, `STUDENT`, and `PARENT`), and **Attribute-Based Access Control (ABAC)** for section allocations and parent-child relationships. Asynchronous event fan-out and heavy PDF report-card generation are offloaded to a dedicated Spring Boot `worker` runtime communicating via **Amazon SNS**, **SQS (with Dead-Letter Queues)**, **S3 presigned URLs**, and **SES**, all containerised with **Docker Compose** and locally emulated using **Floci**.

---

## LIST OF FIGURES

| Figure No. | Title | Section | Page No. |
| :---: | :--- | :---: | :---: |
| Fig. 4.1 | Multi-Role Use Case Diagram (Eight System Actors) | 4.3.1 | 12 |
| Fig. 4.2 | Activity Diagram — Authentication & Tenant Context Resolution | 4.3.2 | 12 |
| Fig. 4.3 | Activity Diagram — Attendance Marking, Fee Payment & Async Report Card Flow | 4.3.2 | 13 |
| Fig. 5.1 | End-to-End Request & Asynchronous Event Workflow Diagram | 5.1.1 | 14 |
| Fig. 5.2 | Layered System Architecture Diagram (Controller → Service → Repository & AWS) | 5.1.2 | 15 |
| Fig. 5.3 | Containerized Local & Production Cloud Deployment Diagram | 5.1.3 | 15 |

---

## LIST OF TABLES

| Table No. | Title | Section | Page No. |
| :---: | :--- | :---: | :---: |
| Table 2.1 | Project Plan & Work Breakdown Structure | 2.2.2 | 4 |
| Table 2.2 | Milestones & Deliverables Summary | 2.2.3 | 4 |
| Table 2.3 | Project Team Roles & Responsibilities | 2.2.4 | 4 |
| Table 2.4 | Project Schedule & Phase Timeline | 2.3 | 5 |
| Table 3.1 | Eight-Role User Matrix & Permission Scope | 3.3 | 6 |
| Table 3.2 | Development Environment Hardware & Software Specifications | 3.4.1 | 6 |
| Table 3.3 | End-User Environment Specifications | 3.4.2 | 7 |
| Table 5.1 | Database Tables Grouped by Domain & Flyway Migration (`V1`–`V8`) | 5.2.1 | 16 |
| Table 5.2 | Data Dictionary — Platform & Identity Tables | 5.2.2 | 17 |
| Table 5.3 | Data Dictionary — Academic, Directory, Attendance & Gradebook Tables | 5.2.2 | 17 |
| Table 5.4 | Data Dictionary — Billing, Library, Comms & Audit Tables | 5.2.2 | 18 |
| Table 6.1 | Backend Module & Layered Component Mapping | 6.2 | 19 |
| Table 7.1 | Test Cases & Verification Results Matrix | 7.4 | 24 |
| Table 8.1 | Seeded Demo Credentials & Tenant Slugs | 8 | 26 |

---

## ABBREVIATIONS

| Abbreviation | Full Form |
| :--- | :--- |
| **ABAC** | Attribute-Based Access Control |
| **ACID** | Atomicity, Consistency, Isolation, Durability |
| **API** | Application Programming Interface |
| **CORS** | Cross-Origin Resource Sharing |
| **DDL / DML** | Data Definition Language / Data Manipulation Language |
| **DLQ** | Dead-Letter Queue |
| **DTO** | Data Transfer Object |
| **ERD** | Entity-Relationship Diagram |
| **HMAC** | Hash-based Message Authentication Code |
| **HTTP / HTTPS** | Hypertext Transfer Protocol / Secure |
| **IAM** | Identity and Access Management |
| **JDBC** | Java Database Connectivity |
| **JPA** | Jakarta Persistence API |
| **JSON** | JavaScript Object Notation |
| **JWKS** | JSON Web Key Set |
| **JWT** | JSON Web Token |
| **KMS** | AWS Key Management Service |
| **MDC** | Mapped Diagnostic Context |
| **OIDC** | OpenID Connect |
| **ORM** | Object-Relational Mapping |
| **PDF** | Portable Document Format |
| **RBAC** | Role-Based Access Control |
| **REST** | Representational State Transfer |
| **RLS** | Row-Level Security |
| **SaaS** | Software as a Service |
| **SES** | Amazon Simple Email Service |
| **SMS** | School Management System |
| **SNS** | Amazon Simple Notification Service |
| **SPA** | Single-Page Application |
| **SQS** | Amazon Simple Queue Service |
| **SSM** | AWS Systems Manager |
| **UI / UX** | User Interface / User Experience |
| **UUID** | Universally Unique Identifier |

---

## 1. INTRODUCTION

### 1.1 Project Details

**EduCloud** is a cloud-native, multi-tenant **School Management System (SMS)** designed to serve educational institutions ranging from individual K–12 academies to multi-campus school networks. Unlike single-school software installations that require separate deployments per institution, EduCloud provides a centralized control plane (`platform` tenant) alongside isolated school workspaces (`greenwood`, `riverside`, or newly onboarded school slugs). Each school operates within a logically isolated tenant boundary backed by database-enforced **PostgreSQL Row-Level Security (RLS)**.

The codebase follows a clean **modular monolith** architecture for synchronous REST APIs paired with a decoupled **asynchronous worker service** sharing the same domain core and Flyway-versioned relational schema.

### 1.2 Purpose

The primary purpose of EduCloud is to eliminate administrative bottlenecks, manual paperwork, and disconnected legacy systems in schools by delivering a unified, role-tailored digital platform. Specifically, it aims to:
1. Centralize academic setup, student records, attendance tracking, homework distribution, examinations, fee collection, expenses, and library circulation into a single source of truth.
2. Provide strict **role-based separation of duties** across eight specialized stakeholders (`Super Admin`, `School Admin`, `Principal`, `Teacher`, `Accountant`, `Librarian`, `Student`, and `Parent`).
3. Ensure verifiable multi-tenant data privacy and financial integrity through database-level RLS policies, append-only ledger accounting, and immutable audit trails.

### 1.3 Scope

The system encompasses the complete operational lifecycle of a school and multi-tenant SaaS operator:
- **Platform Governance:** Tenant onboarding, subscription plans & student caps, global platform settings, and school administrator provisioning.
- **School Configuration:** Multi-campus metadata, feature flags, RBAC user management, academic years, grading terms, grade levels, sections, subjects, teacher subject allocations, and timetables.
- **Academic & Classroom Operations:** Student enrollment with guardian links, daily/subject attendance marking, parent leave requests with Principal approvals, homework assignments, continuous assessments, bulk score entry, and automated PDF report card generation.
- **Financial Accounting:** Grade-based fee structures, batch invoice generation, simulated/gateway checkout & HMAC-verified Stripe webhook reconciliation, append-only financial ledger, expense recording, and net cash-flow reporting.
- **Library Operations:** Book catalog management, copy availability tracking, loan issuance, book returns, fine assessment, and fine payment settlement.
- **Notifications & Observability:** Targeted announcements, asynchronous email alerts via SES/SQS, S3 presigned document uploads/downloads, and human-readable audit logs.

### 1.4 Objective

- Design and implement a strict **Controller → Service → Repository** backend using **Spring Boot 4** and **Spring Data JPA**.
- Enforce zero cross-tenant data leakage using **PostgreSQL `FORCE ROW LEVEL SECURITY`** with a `NOBYPASSRLS` application role (`sms_app`).
- Support **8 distinct roles** with tailored navigation tabs, least-privilege API security (`@PreAuthorize`), and relationship-aware ABAC checks.
- Offload long-running tasks (PDFBox report card generation and bulk email notifications) using **SNS → SQS → Worker → S3/SES**.
- Deliver an intuitive, type-safe **React 19 + TypeScript** frontend with clear user feedback and zero raw JSON exposure in UI details.

### 1.5 Technologies

#### 1.5.1 React 19 & TypeScript (Vite) – Frontend Framework
The client interface is built as a Single-Page Application (SPA) using **React 19.0.0**, **TypeScript 5.7.3**, **Vite 6.1.0**, and **Lucide React 0.475.0** icons. TypeScript interfaces (`frontend/src/types.ts`) mirror backend DTO contracts end-to-end, catching schema mismatches at compile time. State-driven role navigation filters available tabs dynamically using the authenticated user's `permissions` and `roles` returned by `/api/v1/me`.

#### 1.5.2 Java 25 & Spring Boot 4 – Backend Framework
The server runtime executes on **Java 25** with **Virtual Threads** (`spring.threads.virtual.enabled=true`) and **Spring Boot 4.0.5**. It leverages:
- **Spring Web MVC (`spring-boot-starter-webmvc`)** and **Jakarta Validation** for clean REST APIs and standardized RFC 7807 `ProblemDetail` error responses.
- **Spring Security + OAuth2 Resource Server** for Cognito RS256 JWT validation and method-level RBAC.
- **Spring Data JPA + Hibernate ORM** (`ddl-auto: validate`) adhering strictly to **Controller → Service → Repository**.
- **Java 25 `ScopedValue`** (`TenantContext`) for lock-free, immutable tenant and actor propagation across virtual threads.
- **Apache PDFBox 3.0.4** for programmatic report-card PDF generation in the worker profile.

#### 1.5.3 PostgreSQL 17 (RLS) & Valkey 8 – Database & Cache Services
- **PostgreSQL 17 (`postgres:17-alpine`)** serves as the ACID transactional datastore, managed declaratively with **Flyway** SQL migrations (`V1` through `V8`). Every tenant-owned table enforces `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` against `app.current_tenant_id`.
- **Valkey 8 (`valkey/valkey:8-alpine`)** provides high-speed caching for tenant slug resolution, feature lookup, and Redis-compatible rate limiting.

#### 1.5.4 AWS Services (Floci) & Docker Compose – Cloud & Deployment Platform
The system integrates **Spring Cloud AWS 4.0.1** and **AWS SDK v2** for:
- **Amazon Cognito (`cognitoidentityprovider`):** User authentication, JWT issuance, custom `custom:tenant_id` claims, and JWKS validation.
- **Amazon S3:** Direct browser-to-storage presigned uploads (student photos, leave attachments) and worker-generated report card PDFs (`sms-documents-local`, `sms-report-cards-local`).
- **Amazon SNS & SQS (+ DLQ):** Pub/sub domain event fan-out (`sms-domain-events`) to durable queues (`sms-notifications-queue`, `sms-report-cards-queue`).
- **Amazon SES, KMS, Secrets Manager, and SSM:** Outbound notifications, encryption keys, webhook signing secrets, and runtime parameters.
- **Docker Compose & Floci:** Emulates all AWS primitives locally on port `4566` (`floci/floci:latest`), orchestrating `postgres`, `valkey`, `backend`, `worker`, and `adminer` reproducibly.

---

## 2. PROJECT MANAGEMENT

### 2.1 Feasibility Study

#### 2.1.1 Technical Feasibility
All selected technologies—Java 25, Spring Boot 4, Spring Data JPA, PostgreSQL 17, React 19, TypeScript, and Docker—are mature, open-standard platforms with extensive community and enterprise backing. Local AWS emulation via **Floci** eliminates cloud sandbox friction while exercising identical AWS SDK v2 code paths used in production ECS/RDS deployments. PostgreSQL RLS coupled with Java 25 `ScopedValue` and `TransactionTemplate` guarantees tenant isolation technically without managing dozens of separate databases.

#### 2.1.2 Time Schedule Feasibility
By scoping the backend as a **modular monolith** with shared domain packages and Flyway schema evolution rather than premature microservices, development remained tightly coordinated. Incremental vertical slices (`V1`–`V8`) allowed core multi-tenancy and RBAC to stabilize before adding library circulation, homework, timetables, expenses, and JPA refactoring within the allocated schedule.

#### 2.1.3 Operational Feasibility
Schools require minimal onboarding friction. A browser-only React SPA eliminates desktop installation on school PCs, while seeded demo accounts across all 8 roles enable immediate validation by administrators, teachers, accountants, librarians, students, and parents. Role-specific tabs ensure non-technical users only see workflows relevant to their duties.

#### 2.1.4 Implementation Feasibility
Using **Controller → Service → Repository** conventions, Maven containerized builds (`maven:3-eclipse-temurin-25`), automated schema validation (`ddl-auto: validate`), and Testcontainers integration testing ensures any developer or DevOps engineer can clone, bootstrap Floci (`./scripts/bootstrap-floci.sh`), and launch the entire stack in minutes.

### 2.2 Project Planning

#### 2.2.1 Development Approach & Justification
An **Iterative & Incremental Agile** methodology was chosen over strict Waterfall:
1. **Incremental Risk Reduction:** Highest-risk infrastructure concerns—Cognito JWT integration and PostgreSQL RLS tenant binding—were built and integration-tested (`TenantIsolationRlsTest`) in Iteration 1.
2. **Domain-Driven Vertical Slices:** Academic, attendance, gradebook, billing, library, and communications modules were added incrementally with Flyway migrations (`V1`–`V8`).
3. **Continuous Refactoring:** Once all 8-role workflows stabilized, the backend persistence layer was cleanly refactored from raw SQL templates to **Spring Data JPA** repositories and pure **Controller → Service → Repository** layering without breaking API contracts.

#### 2.2.2 Project Plan

| Phase | Activity Description | Primary Output |
| :--- | :--- | :--- |
| **Phase 1** | Requirements gathering & 8-role RBAC matrix definition | Role matrix & architecture blueprint |
| **Phase 2** | Core platform, RLS setup, Cognito auth & Flyway `V1`–`V5` | Multi-tenant API foundation & RLS test |
| **Phase 3** | Academic, directory, attendance, gradebook & async PDF worker | Core classroom & SQS/S3 pipelines |
| **Phase 4** | Billing, library (`V7`), timetable/homework/expenses (`V8`) & React UI | Full 8-role SPA & API coverage |
| **Phase 5** | Pure `Controller → Service → Repository` JPA refactor & E2E verification | Refactored backend & verified test suite |

*Table 2.1: Project Plan & Work Breakdown Structure*

#### 2.2.3 Milestones & Deliverables

| Milestone | Deliverable | Verification Gate |
| :--- | :--- | :--- |
| **M1** | Multi-tenant PostgreSQL schema (`V1`–`V5`) + Cognito/Floci bootstrap | `TenantIsolationRlsTest` passes via Testcontainers |
| **M2** | Async Worker (`SNS`/`SQS` + PDFBox + S3 + SES) | Report cards transition `QUEUED → READY` with valid PDF |
| **M3** | Complete 8-Role Workflows (`V7`, `V8`) & Frontend Tabs | All 8 roles verified in UI & TypeScript build (`npm run build`) |
| **M4** | Strict Layered Architecture Refactor & Documentation | `mvn -B test` + Live 8-role E2E test suite pass |

*Table 2.2: Milestones & Deliverables Summary*

#### 2.2.4 Roles & Responsibilities

| Project Role | Responsibilities |
| :--- | :--- |
| **System Architect & Backend Lead** | Multi-tenant RLS design, Spring Boot 4 layered `Controller → Service → Repository` services, Spring Security Cognito integration, Flyway migrations. |
| **Frontend Engineer** | React 19 + TypeScript SPA, dynamic permission-based navigation, RolePanels components, presigned S3 upload/download integration. |
| **Cloud & DevOps Engineer** | Docker Compose orchestration, Floci AWS bootstrap automation, Valkey caching, container build pipelines (`maven:3-eclipse-temurin-25`). |
| **QA & Security Engineer** | Testcontainers RLS isolation tests, RBAC/ABAC negative authorization checks, live end-to-end 8-role API and worker verification. |

*Table 2.3: Project Team Roles & Responsibilities*

### 2.3 Project Scheduling

| Week / Iteration | Key Activities | Status |
| :--- | :--- | :---: |
| **Week 1** | System design, Flyway `V1`–`V4` schema design, Floci & Cognito OIDC setup | Completed |
| **Week 2** | `TenantContext` (`ScopedValue`), `TenantAwareDataSource`, core APIs & `TenantIsolationRlsTest` | Completed |
| **Week 3** | Async `worker` profile (PDFBox, S3 presigning, SNS/SQS/SES) & billing webhooks | Completed |
| **Week 4** | Expansion to 8 roles (`V7`, `V8`), React 19 UI tabs & human-readable audit log formatting | Completed |
| **Week 5** | Full Spring Data JPA entity/repository migration (`Controller → Service → Repository`), E2E validation & documentation | Completed |

*Table 2.4: Project Schedule & Phase Timeline*

---

## 3. SYSTEM REQUIREMENTS STUDY

### 3.1 Study of Current System

In many K–12 institutions, daily operations depend on disconnected spreadsheets, paper attendance registers, physical library ledger notebooks, and separate desktop fee billing tools. Academic coordinators manually collect mark sheets from teachers via email to compile term report cards in word processors, while parents must visit the school office or wait for printed circulars to learn about absences, overdue library books, homework deadlines, or fee dues.

### 3.2 Problems in Current System

1. **Data Silos & Duplication:** Student demographics exist separately in admission files, exam sheets, fee registers, and library cards, causing inconsistent records.
2. **Lack of Real-Time Visibility:** Parents and students cannot check daily attendance, assigned homework, timetables, or fee receipts online.
3. **High Manual Effort for Report Cards & Billing:** Generating term-end PDF report cards and reconciling partial fee payments with ledger entries is slow and error-prone.
4. **Weak Security & Multi-School Scaling:** Desktop systems lack role-based access control, audit logs, and multi-tenant isolation required to manage multiple schools cleanly.

### 3.3 User Characteristics

EduCloud serves **eight distinct roles**, each mapped to tailored permissions and UI tabs:

| Role Code | Display Name | Primary Functional Focus & Capabilities |
| :--- | :--- | :--- |
| `SUPER_ADMIN` | Super Admin | Manage school tenants, subscription plans & student caps, global platform config (`platform_configs`), and provision tenant School Admins. |
| `SCHOOL_ADMIN` | School Admin | Manage school settings (name, timezone, currency), users & role assignments, academic years, terms, grades, sections, subjects, teacher allocations, timetables, campuses, feature flags, and audit logs. |
| `PRINCIPAL` | Principal | Manage teacher allocations, academic approvals (parent leave requests, locking terms, publishing report cards), and view school summary & financial reports. |
| `TEACHER` | Teacher | View assigned timetable, mark section attendance, create assessments & bulk-enter student marks, publish homework, and review student performance. |
| `ACCOUNTANT` | Accountant | Manage grade fee structures, batch-generate term invoices, record payments/checkouts, inspect append-only financial ledger, log school expenses, and generate financial net cash-flow reports. |
| `LIBRARIAN` | Librarian | Manage library book catalog & copy inventory, issue/return student loans, assess overdue/damage fines, and settle fine payments. |
| `STUDENT` | Student | View personal timetable, own attendance records, marks/report cards, assigned homework, and fee invoices. |
| `PARENT` | Parent | View linked child's timetable, attendance records, marks/report cards, homework, invoices, submit fee payments, and file student leave requests. |

*Table 3.1: Eight-Role User Matrix & Permission Scope*

### 3.4 Hardware & Software Requirements

#### 3.4.1 Development Environment

| Component | Minimum / Used Specification |
| :--- | :--- |
| **Processor** | Apple Silicon / x86_64 Multi-Core CPU (4+ cores recommended for Docker + Testcontainers) |
| **Memory (RAM)** | 8 GB minimum (16 GB recommended for running Postgres, Valkey, Floci, Backend, Worker, Vite) |
| **Storage** | 10 GB free disk space for Docker images, Maven `.m2` cache, and `node_modules` |
| **Operating System** | macOS / Linux / Windows (WSL2) |
| **Runtime & Build Tools** | Docker Desktop, Docker Compose, Node.js 20+, npm, JDK 25 (`maven:3-eclipse-temurin-25`) |

*Table 3.2: Development Environment Hardware & Software Specifications*

#### 3.4.2 User Environment

| Component | Minimum Specification |
| :--- | :--- |
| **Device** | Desktop, Laptop, Tablet, or Smartphone |
| **Browser** | Modern evergreen browser (Chrome 120+, Safari 17+, Firefox 120+, Edge 120+) |
| **Network** | Broadband or 4G/5G connection with HTTPS access |

*Table 3.3: End-User Environment Specifications*

### 3.5 Constraints

#### 3.5.1 Regulatory Policies
Student educational records, guardian contact information, and fee transaction records require strict privacy separation across schools and compliance with institutional data-retention and auditability policies (`audit_logs` and append-only `ledger_entries`).

#### 3.5.2 Hardware Limitations
To run comfortably on standard developer laptops and cost-effective cloud containers (`ECS Fargate`), the backend relies on Java 25 Virtual Threads to minimize OS thread memory footprint and uses a single PostgreSQL pool (`HikariCP`) shared safely across tenants via RLS rather than provisioning separate database instances per school.

#### 3.5.3 Interfaces with Other Applications
- **Identity Provider:** Externalized via OpenID Connect / Amazon Cognito (`cognito-idp`), verifying RS256 signatures via JWKS URI.
- **Object Storage & Email:** Integrated with Amazon S3 (presigned URLs) and Amazon SES for decoupled binary storage and outbound mail.
- **Payment Webhooks:** Exposes `/api/v1/webhooks/payments/stripe` secured via HMAC-SHA256 signature verification backed by Secrets Manager.

#### 3.5.4 Security & Data Protection
- Every JWT must match the tenant context (`custom:tenant_id` vs `X-Tenant-Slug`).
- PostgreSQL connections run as `sms_app` with `NOBYPASSRLS` and execute `SELECT set_config('app.current_tenant_id', ?, false)` on borrow and `RESET app.current_tenant_id` on close.
- Zero trust at the controller/service layer: `@PreAuthorize` checks permissions on every route, plus ABAC enforcement (`SecurityContext` user ID linked to section allocations or student-guardian links).

### 3.6 Assumptions & Dependencies

- Docker Compose services (`postgres`, `valkey`, `floci`) are healthy and bootstrapped via `./scripts/bootstrap-floci.sh` prior to local API login.
- Monetary quantities are stored and computed in **integer minor units** (e.g., cents: `$150.00 = 15000`) to avoid floating-point rounding anomalies.
- All database schema modifications are managed strictly via versioned Flyway migrations (`V1`–`V8`), never via Hibernate auto-DDL (`ddl-auto: validate`).

---

## 4. SYSTEM ANALYSIS

### 4.1 Requirements of New System

#### 4.1.1 User Requirements
- **Single Sign-On Experience:** Users enter a school slug (`greenwood`, `platform`, etc.), email, and password to immediately land on a role-appropriate workspace.
- **Role-Focused Workflows:** Teachers only see relevant attendance, homework, and score-entry tools; Accountants only interact with billing, invoices, ledger, expenses, and financial summary; Librarians manage catalog/loans/fines; Parents & Students view clear personal academic and billing records.
- **Human-Readable Auditability:** Administrators must see cleanly formatted key-value audit details rather than raw JSON payloads.
- **Self-Service Leave & Fee Flows:** Parents can request student leave online (with optional S3 medical document upload) and track Principal approval; students/parents can download published PDF report cards anytime.

#### 4.1.2 System Requirements
- **Strict Layered Backend:** Every API endpoint flows strictly through **Controller → Service → Repository** (`JpaRepository`), keeping controllers thin and repositories free of business logic.
- **Tenant Isolation Integrity:** Database queries must automatically restrict rows to the authenticated tenant (`app.current_tenant_id`) before returning to the application.
- **Asynchronous Resilience:** Report card batch generation and notification fan-out must execute asynchronously on `worker` via SQS with DLQ fallback, preventing HTTP request timeouts.
- **Idempotent Financial Transactions:** Payment checkouts and Stripe webhooks must enforce idempotency keys (`UNIQUE (tenant_id, idempotency_key)`) and atomic invoice balance updates.

### 4.2 Features of the System

1. **Multi-Tenant Control Plane (`SUPER_ADMIN`):** Onboard new school tenants, configure subscription plans (`GROWTH`, `ENTERPRISE`), enforce `max_students`, update global `platform_configs`, and provision school admins into both Cognito and PostgreSQL.
2. **School Administration (`SCHOOL_ADMIN`):** Configure school profile, manage staff/student/parent accounts, define academic years, terms, grades, sections, subjects, teacher allocations, and weekly timetables; toggle feature flags and inspect audit trails.
3. **Academic Oversight (`PRINCIPAL`):** Monitor real-time school summary KPIs (`totalStudents`, `totalTeachers`, `pendingLeaveApprovals`, `pendingInvoicesMinor`), approve/reject parent leave requests, lock grading terms, and publish term report cards.
4. **Classroom Delivery (`TEACHER`):** View personal teaching timetable, mark section attendance (`PRESENT`, `ABSENT`, `LATE`, `EXCUSED`) with auto-notifications for absences, publish homework assignments, create weighted assessments, and submit bulk student marks.
5. **Financial Management (`ACCOUNTANT`):** Define grade fee structures, batch-generate term invoices for enrolled students, record payments, track append-only `ledger_entries`, log operational `expenses`, and view net cash-flow reports (`totalInvoiced - totalExpenses` / collected cash flow).
6. **Library Management (`LIBRARIAN`):** Maintain ISBN book catalog with real-time `available_copies`, issue books to students, record returns, assess overdue/damage fines, and mark fines paid.
7. **Student & Parent Portals (`STUDENT`, `PARENT`):** Access personal/child timetables, attendance history, assessment marks, homework assignments, invoices, and published PDF report cards; parents can also initiate leave requests and fee checkouts.

### 4.3 System Activity

#### 4.3.1 Use Case Diagram

```mermaid
flowchart LR
    SA(["Super Admin"]) --> UC1(["Manage Tenants, Subscriptions & Platform Config"])
    SA --> UC2(["Provision Tenant School Admins"])

    ADM(["School Admin"]) --> UC3(["Manage Users, Roles & School Settings"])
    ADM --> UC4(["Configure Academic Years, Sections & Timetables"])

    PRI(["Principal"]) --> UC5(["Approve Leave Requests & Lock Terms"])
    PRI --> UC6(["Publish Report Cards & View School Summary"])

    TCH(["Teacher"]) --> UC7(["Mark Section Attendance & Assign Homework"])
    TCH --> UC8(["Create Assessments & Enter Bulk Marks"])

    ACC(["Accountant"]) --> UC9(["Manage Fee Structures & Batch Invoices"])
    ACC --> UC10(["Record Expenses & View Financial Reports"])

    LIB(["Librarian"]) --> UC11(["Manage Book Catalog & Issue/Return Loans"])
    LIB --> UC12(["Assess & Collect Library Fines"])

    STU(["Student"]) --> UC13(["View Timetable, Attendance, Marks & Homework"])
    PAR(["Parent"]) --> UC13
    PAR --> UC14(["Submit Leave Requests & Pay Invoices"])
```
*Fig. 4.1: Multi-Role Use Case Diagram (Eight System Actors)*

#### 4.3.2 Activity Diagrams

```mermaid
flowchart TD
    Start([Start]) --> Login[Submit tenantSlug, email, password]
    Login --> Resolve[Resolve Tenant via Valkey / Postgres]
    Resolve --> Cognito{Cognito Auth Valid?}
    Cognito -- No --> Err401[Return 401 Unauthorized]
    Cognito -- Yes --> Issue[Return RS256 idToken & Tenant Metadata]
    Issue --> ApiReq[Subsequent Request with Bearer idToken + X-Tenant-Slug]
    ApiReq --> Verify[Verify JWT via JWKS & Match custom:tenant_id]
    Verify -- Mismatch --> Err403[Return 403 Forbidden]
    Verify -- Match --> Bind[Bind Java 25 ScopedValue TENANT_ID]
    Bind --> LoadActor[Transaction: Set app.current_tenant_id & Load Actor RBAC/ABAC]
    LoadActor --> Exec[Execute Controller -> Service -> Repository]
    Exec --> Reset[Close Connection: RESET app.current_tenant_id]
    Reset --> End([Return JSON Response])
```
*Fig. 4.2: Activity Diagram — Authentication & Tenant Context Resolution*

```mermaid
flowchart TD
    TStart([Teacher / Principal Action]) --> Branch{Workflow}
    Branch -- Mark Attendance --> SaveAtt[Save AttendanceSession & AttendanceRecords]
    SaveAtt --> HasAbsent{Any ABSENT?}
    HasAbsent -- Yes --> PubSNS[Publish Event to SNS: sms-domain-events]
    HasAbsent -- No --> DoneAtt([Return Attendance Summary])
    PubSNS --> NotifQ[SQS: sms-notifications-queue]
    NotifQ --> WorkerSES[Worker sends SES Email & Saves notification_deliveries]

    Branch -- Publish Report Cards --> EnqRC[Upsert QUEUED ReportCard Rows & Send SQS Job]
    EnqRC --> RepQ[SQS: sms-report-cards-queue]
    RepQ --> WorkerPDF[Worker Renders PDF via Apache PDFBox]
    WorkerPDF --> UploadS3[Upload PDF to S3: tenants/tenantId/report-cards/...]
    UploadS3 --> ReadyDB[Update report_cards status = READY + s3_object_key]
```
*Fig. 4.3: Activity Diagram — Attendance Marking & Async Report Card Generation*

---

## 5. SYSTEM DESIGN

### 5.1 System Architecture

#### 5.1.1 Workflow Diagram

```mermaid
sequenceDiagram
    autonumber
    actor User as Authenticated User (React 19 SPA)
    participant Sec as SecurityConfig (TenantContextFilter)
    participant Ctrl as REST Controller (@RestController)
    participant Svc as Domain Service (@Service)
    participant Repo as JPA Repository (JpaRepository)
    participant DS as TenantAwareDataSource
    participant DB as PostgreSQL 17 (FORCE RLS)

    User->>Sec: HTTP Request + Bearer JWT + X-Tenant-Slug
    Sec->>Sec: Validate JWT & Bind ScopedValue(TENANT_ID, ACTOR)
    Sec->>Ctrl: Dispatch to @PreAuthorize Endpoint
    Ctrl->>Svc: Delegate Business Call (DTO)
    Svc->>Repo: Execute JPA Query / Persist Entity
    Repo->>DS: Borrow JDBC Connection
    DS->>DB: SELECT set_config('app.current_tenant_id', tenantId, false)
    Repo->>DB: Execute Parameterized SQL (RLS Filtered)
    DB-->>Repo: Tenant-Scoped ResultSet
    DS->>DB: RESET app.current_tenant_id (on close)
    Repo-->>Svc: Domain Entity List
    Svc-->>Ctrl: Mapped Response DTO
    Ctrl-->>User: HTTP 200 / 201 JSON
```
*Fig. 5.1: End-to-End Request & Strict Layered Workflow Diagram*

#### 5.1.2 Architecture Diagram

```mermaid
flowchart TB
    SPA["Presentation Layer<br/>React 19 + TypeScript SPA (:5173)"]
    subgraph Backend["Application Layer (Spring Boot 4.0.5 + Java 25 Virtual Threads)"]
        Filter["Cross-Cutting Security<br/>JwtDecoder · TenantContextFilter · GlobalExceptionHandler"]
        Controllers["Controllers (@RestController)<br/>Platform · Identity · Academic · Directory · Attendance<br/>Gradebook · Billing · Library · Comms · Document"]
        Services["Services (@Service + @Transactional / TransactionTemplate)<br/>Domain Validation · Audit Logging · ABAC Checks · AWS Dispatch"]
        Repos["Repositories (Spring Data JpaRepository)<br/>34 JPA Entities · Strictly Zero Business Logic"]
    end
    subgraph Infra["Infrastructure & Asynchronous Services"]
        PG[("PostgreSQL 17<br/>FORCE RLS + Flyway V1-V8")]
        Valkey[("Valkey 8<br/>Tenant Cache & Rate Limit")]
        AWS["AWS / Floci (:4566)<br/>Cognito · S3 · SNS · SQS · SES · KMS · Secrets · SSM"]
        Worker["Worker Runtime (profile: worker :8081)<br/>WorkerListeners -> WorkerService -> PDFBox / SES"]
    end

    SPA -->|REST JSON + Presigned URLs| Filter --> Controllers --> Services --> Repos
    Repos --> PG
    Services --> Valkey
    Services --> AWS
    AWS -->|SQS Events| Worker
    Worker --> Repos
    Worker --> AWS
```
*Fig. 5.2: Layered System Architecture Diagram (Controller → Service → Repository & AWS)*

#### 5.1.3 Deployment Diagram

```mermaid
flowchart LR
    subgraph Host["Docker Compose Host Network"]
        Vite["Frontend Dev/CDN<br/>React 19 (:5173)"]
        API["Container: backend<br/>Spring Boot API (:8080)<br/>Profiles: local, api"]
        Wkr["Container: worker<br/>Spring Boot Worker (:8081)<br/>Profiles: local, worker"]
        PG[("Container: postgres<br/>postgres:17-alpine (:5432)<br/>Volume: sms_pg_data")]
        VK[("Container: valkey<br/>valkey:8-alpine (:6379)<br/>Volume: sms_valkey_data")]
        Adm["Container: adminer<br/>DB Admin UI (:8082)"]
        Floci["Container: floci<br/>floci/floci:latest (:4566)<br/>Cognito·S3·SQS·SNS·SES·KMS"]
    end

    Vite -->|HTTP /api/v1| API
    Vite -.->|Presigned PUT/GET| Floci
    API --> PG
    API --> VK
    API --> Floci
    Wkr --> PG
    Wkr --> VK
    Wkr --> Floci
    Adm --> PG
```
*Fig. 5.3: Containerized Local & Production-Equivalent Deployment Diagram*

### 5.2 Database Design

#### 5.2.1 PostgreSQL Relational Schema & Row-Level Security Structure

EduCloud uses a **shared-schema, database-enforced multi-tenant relational design** across **34 tables** versioned in Flyway (`V1` through `V8`):
- **Global Control-Plane Tables (No RLS):** `tenants`, `permissions`, `platform_configs`.
- **Tenant-Scoped Tables (`ENABLE` + `FORCE ROW LEVEL SECURITY`):** All remaining 31 tables carry a non-null `tenant_id UUID REFERENCES tenants(id)` guarded by:
  ```sql
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  ```

| Flyway Migration | Tables Created / Altered | Domain Purpose |
| :--- | :--- | :--- |
| `V1__core_platform_and_rls.sql` | `tenants`, `permissions`, `campuses`, `feature_flags`, `users`, `roles`, `role_permissions`, `user_role_assignments` | Multi-tenant core, RBAC, campuses, RLS bootstrap (`sms_app`) |
| `V2__academic_and_directory.sql` | `academic_years`, `terms`, `grade_levels`, `sections`, `subjects`, `section_subject_allocations`, `students`, `guardians`, `student_guardian_links`, `enrollments` | Academic hierarchy, student & parent directory |
| `V3__attendance_and_gradebook.sql` | `attendance_sessions`, `attendance_records`, `leave_requests`, `assessments`, `assessment_scores`, `report_cards` | Attendance tracking, leave workflow, exams & report cards |
| `V4__billing_comms_and_audit.sql` | `fee_structures`, `invoices`, `invoice_line_items`, `payments`, `ledger_entries`, `announcements`, `notification_deliveries`, `audit_logs` | Tuition billing, append-only ledger, comms & audit trail |
| `V5`–`V6` | Seed data & permission refinements | Seeded `greenwood` & `riverside` demo tenants |
| `V7__eight_roles_and_library.sql` | `library_books`, `library_loans` + `platform` tenant (`SUPER_ADMIN`) + 8 roles | Full 8-role RBAC + library catalog & loan tracking |
| `V8__role_workflows_...sql` | `platform_configs`, `timetable_slots`, `homeworks`, `expenses` + subscription & fine columns | Subscriptions, timetables, homework, expenses & library fines |

*Table 5.1: Database Tables Grouped by Domain & Flyway Migration (`V1`–`V8`)*

#### 5.2.2 Data Dictionary

##### Platform & Identity Tables

| Table | Key Columns & Types | Constraints & Notes |
| :--- | :--- | :--- |
| `tenants` | `id` (UUID PK), `slug` (VARCHAR 63 UQ), `name` (VARCHAR 200), `timezone`, `currency`, `status`, `subscription_plan`, `subscription_status`, `max_students` (INT), `version` (BIGINT) | Global tenant registry; default `POOL` isolation |
| `platform_configs` | `config_key` (VARCHAR 100 PK), `config_value` (TEXT), `updated_at` (TIMESTAMPTZ) | Global Super Admin settings (`library_daily_fine_minor`, etc.) |
| `campuses` | `id` (UUID PK), `tenant_id` (FK), `code` (VARCHAR 32), `name` (VARCHAR 200), `address`, `is_active` (BOOLEAN) | Unique `(tenant_id, code)` |
| `users` | `id` (UUID PK), `tenant_id` (FK), `cognito_sub` (VARCHAR 128), `email` (VARCHAR 255), `full_name`, `phone`, `status` | Unique `(tenant_id, email)` and `(tenant_id, cognito_sub)` |
| `roles` | `id` (UUID PK), `tenant_id` (FK), `code` (VARCHAR 50), `name` (VARCHAR 100), `is_system` (BOOLEAN) | Unique `(tenant_id, code)` across the 8 roles |
| `permissions` | `code` (VARCHAR 100 PK), `module` (VARCHAR 50), `description` (VARCHAR 255) | Global RBAC permission catalog |
| `role_permissions` | `role_id` (FK), `permission_code` (FK), `tenant_id` (FK) | Composite PK `(role_id, permission_code)` |
| `user_role_assignments` | `id` (UUID PK), `tenant_id` (FK), `user_id` (FK), `role_id` (FK), `campus_id` (FK nullable) | Assigns user roles per campus |

*Table 5.2: Data Dictionary — Platform & Identity Tables*

##### Academic, Directory, Attendance & Gradebook Tables

| Table | Key Columns & Types | Constraints & Notes |
| :--- | :--- | :--- |
| `academic_years` | `id` (UUID PK), `tenant_id`, `campus_id`, `name`, `start_date`, `end_date`, `status` | Unique `(tenant_id, campus_id, name)` |
| `terms` | `id` (UUID PK), `tenant_id`, `academic_year_id`, `name`, `sequence_order`, `start_date`, `end_date`, `is_locked` | Prevents edits when `is_locked = TRUE` |
| `grade_levels` / `sections` | `grade_levels(code, name, sort_order)`, `sections(academic_year_id, grade_level_id, name, homeroom_teacher_id, capacity)` | Hierarchical academic structure |
| `subjects` / `section_subject_allocations` | `subjects(code, name, is_elective)`, `allocations(academic_year_id, section_id, subject_id, teacher_id)` | Binds teachers to sections & subjects (ABAC) |
| `timetable_slots` | `id`, `tenant_id`, `section_id`, `subject_id`, `teacher_id`, `day_of_week`, `period_no`, `start_time`, `end_time`, `room` | Unique `(tenant_id, section_id, day_of_week, period_no)` |
| `homeworks` | `id`, `tenant_id`, `section_subject_id`, `title`, `description`, `due_date`, `created_by` | Teacher-published homework per allocation |
| `students` / `guardians` | `students(user_id, admission_no, first_name, last_name, date_of_birth, gender, photo_s3_key, status)`, `guardians(user_id, full_name, email, phone)` | Student & parent profiles linked via `student_guardian_links` |
| `enrollments` | `id`, `tenant_id`, `student_id`, `academic_year_id`, `section_id`, `roll_number`, `status` | Unique `(tenant_id, student_id, academic_year_id)` |
| `attendance_sessions` / `attendance_records` | `sessions(section_id, subject_allocation_id, session_date, marked_by_user_id, lock_status)`, `records(session_id, enrollment_id, status, remarks)` | Unique daily index where `subject_allocation_id IS NULL` |
| `leave_requests` | `id`, `tenant_id`, `enrollment_id`, `start_date`, `end_date`, `reason`, `attachment_key`, `status`, `reviewed_by` | `PENDING`, `APPROVED`, `REJECTED` |
| `assessments` / `assessment_scores` | `assessments(term_id, section_subject_id, title, assessment_type, max_marks, weight_pct)`, `scores(assessment_id, enrollment_id, marks_obtained, is_absent)` | Numeric `(6,2)` precision marks |
| `report_cards` | `id`, `tenant_id`, `enrollment_id`, `term_id`, `percentage`, `gpa`, `letter_grade`, `status`, `s3_object_key`, `published_at` | `QUEUED → READY`, PDF stored in S3 |

*Table 5.3: Data Dictionary — Academic, Directory, Attendance & Gradebook Tables*

##### Billing, Library, Comms & Audit Tables

| Table | Key Columns & Types | Constraints & Notes |
| :--- | :--- | :--- |
| `fee_structures` | `id`, `tenant_id`, `academic_year_id`, `grade_level_id`, `name`, `amount_minor` (BIGINT ≥ 0), `currency`, `frequency` | Integer minor currency units |
| `invoices` / `invoice_line_items` | `invoices(enrollment_id, term_id, invoice_no, total_minor, paid_minor, balance_minor, due_date, status)` | Unique `(tenant_id, invoice_no)` |
| `payments` | `id`, `tenant_id`, `invoice_id`, `idempotency_key`, `gateway`, `gateway_tx_id`, `amount_minor` (> 0), `status` | Unique `(tenant_id, idempotency_key)` |
| `ledger_entries` | `id`, `tenant_id`, `invoice_id`, `payment_id`, `entry_type`, `amount_minor`, `reference`, `posted_at` | Strictly append-only audit ledger |
| `expenses` | `id`, `tenant_id`, `category`, `description`, `amount_minor` (> 0), `currency`, `expense_date`, `recorded_by` | School operational expense log |
| `library_books` / `library_loans` | `books(isbn, title, author, total_copies, available_copies)`, `loans(book_id, student_id, issued_at, due_date, returned_at, status, fine_minor, fine_paid)` | Atomic copy counters & fine tracking |
| `announcements` / `notification_deliveries` | `announcements(title, body, audience_scope, author_user_id)`, `deliveries(recipient_email, channel, subject, status, provider_msg_id)` | Comms & SES delivery log |
| `audit_logs` | `id`, `tenant_id`, `actor_user_id`, `action`, `entity_type`, `entity_id`, `details_json`, `created_at` | Indexed by `(tenant_id, created_at DESC)` |

*Table 5.4: Data Dictionary — Billing, Library, Comms & Audit Tables*

---

## 6. IMPLEMENTATION PLANNING

### 6.1 Implementation Environment

#### 6.1.1 Development Environment
- **Backend Packaging:** `com.sms` modular package structure organized strictly by domain (`platform`, `identity`, `academic`, `directory`, `attendance`, `gradebook`, `billing`, `library`, `comms`, `documents`, `worker`, `shared`).
- **Build & Compilation:** Compiled cleanly inside `maven:3-eclipse-temurin-25` Docker container using Java 25 and Spring Boot 4.0.5 parent POM.
- **Frontend Build:** `frontend/` developed with Vite 6.1, TypeScript strict checking (`tsc -b`), and Lucide icons.

#### 6.1.2 End-User Environment
- **Container Stack:** `docker-compose.yml` deploys `postgres`, `valkey`, `backend` (`:8080`), `worker` (`:8081`), `adminer` (`:8082`), alongside `floci` (`:4566`).
- **Frontend Delivery:** Served via Vite dev server (`:5173`) locally or S3 + CloudFront CDN in AWS production.

### 6.2 Module Specifications

| Domain Module | Controller | Service (`@Service`) | Repositories (`JpaRepository`) |
| :--- | :--- | :--- | :--- |
| **Identity** | `IdentityController` | `IdentityService` | `UserRepository`, `RoleRepository`, `PermissionRepository`, `RolePermissionRepository`, `UserRoleAssignmentRepository` |
| **Platform** | `PlatformController` | `PlatformService`, `TenantLookupService` | `TenantRepository`, `CampusRepository`, `FeatureFlagRepository`, `PlatformConfigRepository`, `AuditLogRepository` |
| **Academic** | `AcademicController` | `AcademicService` | `AcademicYearRepository`, `TermRepository`, `GradeLevelRepository`, `SectionRepository`, `SubjectRepository`, `SectionSubjectAllocationRepository`, `TimetableSlotRepository`, `HomeworkRepository` |
| **Directory** | `DirectoryController` | `DirectoryService` | `StudentRepository`, `GuardianRepository`, `StudentGuardianLinkRepository`, `EnrollmentRepository` |
| **Attendance** | `AttendanceController` | `AttendanceService` | `AttendanceSessionRepository`, `AttendanceRecordRepository`, `LeaveRequestRepository` |
| **Gradebook** | `GradebookController` | `GradebookService` | `AssessmentRepository`, `AssessmentScoreRepository`, `ReportCardRepository` |
| **Billing** | `BillingController` | `BillingService` | `FeeStructureRepository`, `InvoiceRepository`, `InvoiceLineItemRepository`, `PaymentRepository`, `LedgerEntryRepository`, `ExpenseRepository` |
| **Library** | `LibraryController` | `LibraryService` | `LibraryBookRepository`, `LibraryLoanRepository` |
| **Comms** | `CommsController` | `CommsService` | `AnnouncementRepository`, `NotificationDeliveryRepository` |
| **Documents & Worker** | `DocumentController`, `WorkerListeners` | `DocumentService`, `WorkerService` | Reuses domain JPA repositories (`ReportCardRepository`, `NotificationDeliveryRepository`, etc.) |

*Table 6.1: Backend Module & Layered Component Mapping*

#### 6.2.1 Authentication & Multi-Tenant Identity Module
Handles `/api/v1/auth/login` via Cognito `AdminInitiateAuth`, caches active tenant slug lookups in Valkey, validates RS256 JWTs in `SecurityConfig.TenantContextFilter`, binds `ScopedValue` `TENANT_ID` prior to database transactions, enriches Spring Security authorities with RBAC permissions, and exposes `/api/v1/me` plus tenant user creation (`/api/v1/users`).

#### 6.2.2 Platform & School Setup Module
Powers both the `SUPER_ADMIN` control plane (`/api/v1/platform/tenants`, subscriptions, global `platform_configs`, tenant school-admin provisioning using `TransactionTemplate` inside `ScopedValue.where`) and `SCHOOL_ADMIN` school operations (campuses, feature flags, school settings, and human-readable audit logs).

#### 6.2.3 Academic, Timetable & Homework Module
Manages academic years (with single-active activation), terms (including term locking), grade levels, sections, subjects, teacher-to-section-subject allocations, weekly `timetable_slots` (filtering automatically by teacher or student/parent enrollment), and teacher-assigned `homeworks`.

#### 6.2.4 Student Directory, Attendance & Leave Approvals Module
Manages student admission/enrollment and guardian linking (supporting optional presigned S3 student profile photos), daily/subject attendance marking (`POST /api/v1/attendance/sessions`), automatic SNS absence notifications, parent leave submissions, and Principal approval/rejection decisions.

#### 6.2.5 Gradebook & Asynchronous Report Card Module
Supports assessment creation, bulk score upsertion (`PUT /api/v1/gradebook/assessments/{id}/scores/bulk`), student score & performance views, Principal school summary statistics (`/api/v1/gradebook/school-summary`), and SQS-backed report card generation rendered to S3 PDFs by `WorkerService` using Apache PDFBox.

#### 6.2.6 Fee Collection, Invoicing & Expenses Billing Module
Implements grade fee structures, batch invoice generation for active term enrollments, simulated payment checkouts, HMAC-SHA256 verified Stripe webhook processing, immutable `ledger_entries` recording, school operational expense entry (`POST /api/v1/billing/expenses`), and aggregated net cash-flow reporting (`/api/v1/billing/financial-report`).

#### 6.2.7 Library Books, Issuing, Returns & Fines Module
Manages ISBN book inventories with atomic `available_copies` updates on issue/return, loan lifecycle (`ISSUED → RETURNED`), fine assessment (`POST /api/v1/library/loans/{loanId}/assess-fine`), and fine payment recording (`pay-fine`).

#### 6.2.8 Communications, Audit Logs & Role Dashboards
Enables targeted school/section announcements (triggering async SNS → SQS → SES notifications), notification delivery tracking (`/api/v1/notifications`), and React SPA role-aware navigation tabs including `RolePanels.tsx` and formatted audit-detail badges (`formatAuditDetails`).

---

## 7. TESTING

### 7.1 Testing Plan

#### 7.1.1 Functional Testing
Verified every endpoint and UI workflow across all 8 roles (`SUPER_ADMIN`, `SCHOOL_ADMIN`, `PRINCIPAL`, `TEACHER`, `ACCOUNTANT`, `LIBRARIAN`, `STUDENT`, `PARENT`), including positive business flows, validation error handling (`RFC 7807 ProblemDetail`), RBAC `403` enforcement, and async worker completion.

#### 7.1.2 Non-Functional Testing
Focused on multi-tenant security isolation under PostgreSQL `FORCE ROW LEVEL SECURITY`, TypeScript compile-time type safety, JPA Hibernate schema parity (`ddl-auto: validate`), virtual-thread concurrency compatibility with `ScopedValue`, and idempotent billing resilience.

### 7.2 Testing Strategy

#### 7.2.1 Unit Testing
Validated DTO request/response mappings, validation annotations (`@NotBlank`, `@NotNull`, `@Min`, `@Email`), and TypeScript compilation (`tsc -b` + `vite build`).

#### 7.2.2 Integration Testing
Executed `TenantIsolationRlsTest` using **Testcontainers (`postgres:17-alpine`)** running full Flyway `V1`–`V8` migrations and Hibernate entity validation:
- Verified that querying as `greenwood` returns only Greenwood students and querying as `riverside` returns only Riverside students.
- Verified that an unbound connection without `app.current_tenant_id` returns zero rows from RLS-protected tables.

#### 7.2.3 System Testing
Deployed the complete multi-container system (`postgres`, `valkey`, `floci`, `backend`, `worker`) and ran a live end-to-end verification suite exercising real Cognito JWT logins (`idToken`), REST API mutations, cross-tenant isolation on newly created tenants, RBAC denials (`403`), and Floci SQS/SNS/S3/SES asynchronous pipelines.

#### 7.2.4 Performance Testing
Java 25 Virtual Threads (`spring.threads.virtual.enabled=true`) paired with HikariCP connection pooling and Valkey caching ensure sub-second REST responses under concurrent multi-tenant load, while asynchronous report-card PDF generation prevents blocking Tomcat/HTTP request threads.

### 7.3 Testing Methods

#### 7.3.1 White-box Testing
Performed structural verification of internal code paths, confirming:
- Zero `JdbcTemplate` or raw SQL calls remain in `src/main` controllers or services.
- Every `@Service` uses constructor injection and executes `TransactionTemplate` / `@Transactional` strictly *after* `ScopedValue.where(TenantContext.TENANT_ID, tenantId)` binds the JDBC tenant context.

#### 7.3.2 Black-box Testing
Verified external HTTP behavior across all REST endpoints, checking response codes (`200`, `201`, `202`, `400`, `403`), JSON payloads, and downloadable `%PDF` binary headers from presigned S3 URLs without relying on internal implementation details.

### 7.4 Test Cases

| TC ID | Scenario & Role | Input / Action | Expected Result | Observed Status |
| :---: | :--- | :--- | :--- | :---: |
| **TC-01** | PostgreSQL RLS Multi-Tenant Isolation | Run `TenantIsolationRlsTest` in `mvn -B test` (`postgres:17-alpine`) | `greenwood` sees only GW rows, `riverside` sees only RS rows, unbound sees 0 | **PASSED** (`Tests run: 1, Failures: 0`) |
| **TC-02** | Tenant Creation & Isolation (`SUPER_ADMIN`) | `POST /platform/tenants`, `POST .../school-admins`, login new admin -> `GET /students`, `GET /platform/tenants` | Tenant created, admin provisioned, new tenant sees `0` students, gets `403` on `/platform/tenants` | **PASSED** |
| **TC-03** | School Admin Operations (`SCHOOL_ADMIN`) | Login `admin@greenwood.edu` -> `GET /me`, `/users`, `/students`, `/sections`, `/audit-logs`, `PUT /platform/settings` | Returns 7 users, 3 GW students (zero RS leakage), 34 audit logs, settings updated | **PASSED** |
| **TC-04** | Principal Oversight & Approvals (`PRINCIPAL`) | `GET /gradebook/school-summary`, approve leave `POST .../decision`, `POST .../report-cards/generate` | Summary returns `totalStudents=3`, leave `APPROVED`, report cards `QUEUED` (3) | **PASSED** |
| **TC-05** | Teacher Classroom & RBAC (`TEACHER`) | Post homework, mark attendance (`2` entries), view scores, try `POST .../report-cards/generate` | Homework & attendance saved (`totalMarked=2`), report card publish returns `403` | **PASSED** |
| **TC-06** | Billing Expenses & Cash Flow (`ACCOUNTANT`) | `GET /invoices`, `GET /ledger`, `POST /billing/expenses` (`2500`), `GET /financial-report`; Teacher attempts expense | Report shows `totalInvoicedMinor=375000`, `totalCollectedMinor=375000`, `netCashFlowMinor=300000`; Teacher gets `403` | **PASSED** |
| **TC-07** | Library Issue, Fine & Return (`LIBRARIAN`) | Add book (`2` copies) -> issue loan -> assess fine `500` -> pay fine -> return book | Fine marked `finePaid=true`, loan status `RETURNED`, copies restored | **PASSED** |
| **TC-08** | Student & Parent Portals (`STUDENT`, `PARENT`) | View timetable, `my-records`, `my-scores`, homework, invoices; Parent submits leave request | All child/student records scoped properly; leave request created `PENDING` | **PASSED** |
| **TC-09** | Async Worker S3 PDF & SES (`worker`) | Poll `GET /gradebook/report-cards`, fetch `downloadUrl`, check `GET /notifications` | Report cards reach `READY`, S3 download returns valid `986`-byte `%PDF`, `3` notifications logged | **PASSED** |

*Table 7.1: Test Cases & Verification Results Matrix*

---

## 8. USER MANUAL

### 8.1 Getting Started & Logging In

1. Open the EduCloud web application at **http://localhost:5173** (local) or your assigned cloud URL.
2. Enter the **School Slug** (e.g., `platform` for Super Admin, `greenwood` or `riverside` for school users), **Email**, and **Password** (`Password123!` for local demo accounts).
3. Click **Sign In**. Upon Cognito authentication, the left navigation bar automatically displays only the tabs permitted for your role.

| Role | Tenant Slug | Demo Email | Password |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `platform` | `superadmin@educloud.local` | `Password123!` |
| **School Admin** | `greenwood` | `admin@greenwood.edu` | `Password123!` |
| **Principal** | `greenwood` | `principal@greenwood.edu` | `Password123!` |
| **Teacher** | `greenwood` | `teacher@greenwood.edu` | `Password123!` |
| **Accountant** | `greenwood` | `accountant@greenwood.edu` | `Password123!` |
| **Librarian** | `greenwood` | `librarian@greenwood.edu` | `Password123!` |
| **Student** | `greenwood` | `student@greenwood.edu` | `Password123!` |
| **Parent** | `greenwood` | `parent@greenwood.edu` | `Password123!` |

*Table 8.1: Seeded Demo Credentials & Tenant Slugs*

### 8.2 Role-by-Role Usage Guide

1. **Super Admin (`Platform` Tab):**
   - **Onboard School:** Enter a unique slug, school name, timezone, and currency to create a new tenant.
   - **Manage Subscriptions:** Update any school's plan (`STARTER`, `GROWTH`, `ENTERPRISE`), status (`ACTIVE`, `SUSPENDED`), and `maxStudents`.
   - **Provision School Admin:** Select a tenant and supply admin email, full name, and initial password to provision Cognito + tenant RBAC credentials.
   - **Platform Config:** Update global key/value defaults such as `library_daily_fine_minor`.

2. **School Admin (`School Setup`, `Directory`, `Timetable`, `Comms` Tabs):**
   - **School Settings:** Update school name, timezone, and currency; toggle feature flags.
   - **Users & Academic Setup:** Create staff/student/parent users with role & campus assignments; create academic years (and activate them), grades, sections, subjects, teacher subject allocations, and weekly timetable periods.
   - **Audit Logs:** Review chronological activity records cleanly formatted as labeled badges (e.g., `Admission No`, `Amount Minor`).

3. **Principal (`Principal` Oversight Tab, `Attendance`, `Gradebook`, `Billing`):**
   - **KPI Overview:** Review total students, total teachers, pending leave approvals, and pending fee totals.
   - **Leave Approvals:** Approve or reject parent-submitted leave requests with one click.
   - **Publish Report Cards:** Lock a completed grading term and trigger asynchronous PDF report-card generation for all enrolled students.

4. **Teacher (`Timetable`, `Attendance`, `Gradebook` Tabs):**
   - **Timetable & Homework:** Inspect teaching schedule and publish new homework assignments with due dates for assigned section-subjects.
   - **Mark Attendance:** Select Section and Date, mark each student `PRESENT`, `ABSENT`, `LATE`, or `EXCUSED`, and save. Marking a student `ABSENT` automatically queues an email alert to parents.
   - **Gradebook:** Create assessments (Quiz, Midterm, Final) and save bulk marks for the class.

5. **Accountant (`Billing` Tab):**
   - **Fee Structures & Batch Invoicing:** Create grade-level fee rules and generate term invoices for enrolled students in one batch action.
   - **Record Payments & Ledger:** Process invoice payments and audit every debit/payment transaction in the append-only Financial Ledger.
   - **Expenses & Financial Report:** Log school operational expenses (`UTILITIES`, `SALARIES`, `MAINTENANCE`) and view real-time Invoiced, Collected, Pending, Expense, and Net Cash Flow figures.

6. **Librarian (`Library` Tab):**
   - **Catalog:** Add books with ISBN, title, author, and copy count.
   - **Issue & Return Loans:** Issue an available book to a student with a due date; record returns to replenish available copies.
   - **Fines:** Assess overdue/damage fines on active/overdue loans and mark fines as paid upon collection.

7. **Student & Parent (`Dashboard`, `Timetable`, `Attendance`, `Gradebook`, `Billing`, `Comms` Tabs):**
   - **Academics:** View weekly class schedule, assigned homework, daily attendance history, subject marks, and download `READY` PDF report cards.
   - **Fees & Leave (Parent):** Review pending invoices, complete payment checkout, and submit student leave requests with date range and reason.

---

## 9. LIMITATIONS & FUTURE ENHANCEMENTS

### 9.1 Limitations
1. **Simulated Payment Gateway:** Checkout uses simulated gateway transactions and an HMAC-verified webhook endpoint rather than live Stripe/Razorpay merchant credentials.
2. **Local AWS Emulation (`Floci`):** Email dispatch (`SES`), queues (`SQS`), object storage (`S3`), and Cognito run locally via Floci rather than billable production AWS accounts.
3. **Single Academic Campus Defaulting:** While the schema supports multi-campus isolation (`campuses` table), most UI workflows default to the primary campus when managing sections.
4. **Offline Mode:** As an SPA requiring real-time JWT authentication and RLS queries, offline PWA caching is not enabled.

### 9.2 Future Enhancements
1. **Live Payment Gateways & Auto-Reminders:** Connect live Stripe/Razorpay checkout sessions and scheduled EventBridge cron jobs for automated overdue fee and library fine reminders.
2. **Transport & Hostel Modules:** Extend the modular monolith with bus route GPS tracking, pickup manifests, and dormitory room allocation.
3. **Mobile Native Apps (iOS / Android):** Build React Native / Flutter apps for Parents and Teachers with push notifications via Amazon SNS Mobile Push.
4. **Dedicated Analytics Warehouse:** Stream audit, attendance, and financial events to Amazon Redshift / QuickSight for district-wide longitudinal analytics.

---

## 10. CONCLUSION & DISCUSSION

### 10.1 Conclusion
EduCloud demonstrates how a disciplined **Controller → Service → Repository** Spring Boot 4 backend combined with **PostgreSQL Row-Level Security** and **React 19 + TypeScript** can deliver enterprise-grade multi-tenancy without operational complexity. Every domain requirement—from `SUPER_ADMIN` SaaS onboarding to `PARENT` leave requests, `ACCOUNTANT` ledger & cash-flow accounting, `LIBRARIAN` fine collection, and `TEACHER` grading with asynchronous S3 PDF report cards—is cleanly separated by layer, guarded by defense-in-depth RBAC/ABAC and RLS, and verified end-to-end.

### 10.2 Discussion
Two architectural insights proved decisive during development and verification:
1. **Transaction Boundary vs. `ScopedValue` Ordering:** Spring's AOP `@Transactional` proxy borrows a database connection *before* entering a service method body. Binding `TenantContext.TENANT_ID` (`ScopedValue`) inside the caller *before* entering `@Transactional`—or programmatically executing transactions with `TransactionTemplate` inside `ScopedValue.where(...)`—ensures `TenantAwareDataSource` consistently executes `set_config('app.current_tenant_id', ...)` on every borrowed connection.
2. **Layered Modularity:** Enforcing pure `Controller → Service → Repository` boundaries over Spring Data JPA eliminated duplicated SQL, simplified audit logging and validation inside `@Service` classes, and kept controllers lightweight and maintainable as the system scaled across eight roles and 34 database tables.

---

## REFERENCES

1. **Spring Boot 4.0 Documentation** — *Spring Web MVC, Spring Data JPA, Spring Security OAuth2 Resource Server*. https://spring.io/projects/spring-boot
2. **Spring Cloud AWS 4.0 Reference** — *SQS, SNS, S3, and SES Integration with Spring Boot*. https://awspring.io/
3. **PostgreSQL 17 Documentation** — *Row Security Policies (`ENABLE / FORCE ROW LEVEL SECURITY`)*. https://www.postgresql.org/docs/17/ddl-rowsecurity.html
4. **OpenJDK Java 25 Documentation** — *Virtual Threads & Scoped Values (`java.lang.ScopedValue`)*. https://openjdk.org/
5. **React 19 & TypeScript Documentation** — *Building Single-Page Applications with Vite*. https://react.dev/
6. **Flyway Database Migrations** — *Versioned SQL Schema Evolution*. https://documentation.red-gate.com/fd
7. **Apache PDFBox 3.0 Documentation** — *Programmatic PDF Document Generation in Java*. https://pdfbox.apache.org/
8. **Floci Documentation** — *Local AWS Service Emulation for Cloud-Native Development*. https://github.com/floci-io/floci
