# Multi-Tenant School Management System — System Design Diagrams

## 1. Production AWS & Local Floci System Architecture

```mermaid
flowchart TB
    subgraph Clients["Client Layer"]
        Web["React 19 + TypeScript SPA<br/>(Vite :5173 locally / CloudFront in Prod)"]
        WebhookSrc["Payment Gateways<br/>(Stripe / Razorpay HMAC Webhooks)"]
    end

    subgraph Edge["Edge & Security (AWS Prod)"]
        R53["Amazon Route 53<br/>(Wildcard & Custom Domains)"]
        WAF["AWS WAF v2<br/>(OWASP & Rate Limiting)"]
        CF["Amazon CloudFront + ACM<br/>(TLS 1.3 CDN)"]
        S3Web["Amazon S3<br/>(Static SPA Assets)"]
    end

    subgraph Compute["Application Compute (ECS Fargate / Docker Compose)"]
        ALB["Application Load Balancer"]
        API["Spring Boot 4 API (:8080)<br/>Java 25 + Virtual Threads<br/>ScopedValue TenantContext · RBAC/ABAC"]
        Worker["Spring Boot Async Worker (:8081)<br/>Spring profile: worker<br/>PDFBox Report Cards · SES Dispatch"]
    end

    subgraph Security["Identity, Secrets & Encryption (Floci :4566 locally)"]
        Cognito["Amazon Cognito (cognito-idp)<br/>Pool: sms-local-pool · custom:tenant_id"]
        Secrets["Secrets Manager · KMS · SSM<br/>Webhook Secret · CMK · Feature Flags"]
    end

    subgraph Data["Persistence & Cache"]
        RDS["PostgreSQL 17 (RDS Multi-AZ / Compose :5432)<br/>FORCE ROW LEVEL SECURITY · sms_app (NOBYPASSRLS)"]
        Valkey["Valkey 8 (ElastiCache / Compose :6379)<br/>Tenant Cache · Rate Limits · Locks"]
        S3Docs["Amazon S3 (Floci :4566 locally)<br/>sms-documents-local · sms-report-cards-local"]
    end

    subgraph Async["Messaging, Scheduling & Notifications (Floci :4566 locally)"]
        SNS["Amazon SNS + EventBridge<br/>Topic: sms-domain-events · Bus: sms-events"]
        SQS["Amazon SQS + DLQs<br/>sms-notifications-queue · sms-report-cards-queue"]
        SES["Amazon SES + SMS Adapter<br/>noreply@school-saas.local"]
        CW["CloudWatch & CloudTrail<br/>MDC Trace/Tenant Logs · Actuator Metrics"]
    end

    Web --> R53 --> WAF --> CF
    CF --> S3Web
    CF --> ALB --> API
    WebhookSrc --> WAF --> ALB
    Web -.->|"OIDC Login / JWT"| Cognito
    Web -.->|"Direct Presigned PUT/GET"| S3Docs
    API -->|"JWKS Verify"| Cognito
    API -->|"Fetch Secrets / Presign"| Secrets
    API -->|"SET app.current_tenant_id"| RDS
    API --> Valkey
    API --> S3Docs
    API -->|"Publish Events / Enqueue Jobs"| SNS
    API --> SQS
    SNS --> SQS
    SQS --> Worker
    Worker --> RDS
    Worker --> S3Docs
    Worker --> SES
    API --> CW
    Worker --> CW
```

---

## 2. Multi-Tenant Request & PostgreSQL RLS Isolation Flow

```mermaid
sequenceDiagram
    autonumber
    actor User as School User (React SPA)
    participant Cog as Cognito (Floci :4566)
    participant API as Spring Boot 4 API (:8080)
    participant Val as Valkey (:6379)
    participant DB as PostgreSQL 17 (NOBYPASSRLS)

    User->>Cog: POST /api/v1/auth/login (tenantSlug, email, password)
    Cog-->>User: RS256 ID/Access JWT (custom:tenant_id)
    User->>API: API Request + Bearer JWT + X-Tenant-Slug
    API->>Cog: Verify JWT Signature via JWKS
    API->>Val: Lookup Tenant Slug & Check Rate Limit
    API->>API: Validate JWT tenant_id == X-Tenant-Slug & Bind Java 25 ScopedValue
    API->>DB: SELECT set_config('app.current_tenant_id', :tenantId, false)
    DB-->>API: RLS-Filtered Query Rows (Zero Cross-Tenant Leakage)
    API->>DB: RESET app.current_tenant_id on Connection Close
    API-->>User: 200 OK (Scoped Response)
```

---

## 3. Asynchronous Event & Report Card PDF Pipeline

```mermaid
flowchart LR
    Att["Attendance Marked (ABSENT)"] -->|"SNS Publish"| Topic["SNS: sms-domain-events"]
    Bill["Payment Recorded / Webhook"] -->|"SNS Publish"| Topic
    Ann["School Announcement"] -->|"SNS Publish"| Topic
    Topic --> NotifQ["SQS: sms-notifications-queue (+DLQ)"]
    NotifQ --> W1["Worker (@SqsListener)"]
    W1 --> SES["Floci / Amazon SES"]
    W1 --> DB1["PostgreSQL: notification_deliveries"]

    GB["Term Report Card Trigger"] -->|"SQS Send"| RepQ["SQS: sms-report-cards-queue (+DLQ)"]
    RepQ --> W2["Worker (@SqsListener)"]
    W2 --> PDF["Apache PDFBox Renderer"]
    PDF --> S3["S3: sms-report-cards-local"]
    W2 --> DB2["PostgreSQL: report_cards (READY)"]
```
