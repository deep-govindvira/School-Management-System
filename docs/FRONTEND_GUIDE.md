# Frontend Guide

The frontend is a **React 19 + TypeScript + Vite 6 + Bootstrap 5.3.9** single-page application in `frontend/`.

## Directory Structure

```text
frontend/src/
├── App.tsx                     # Root composition (AuthProvider, WorkspaceProvider, AppRoutes)
├── contexts/
│   └── AuthContext.tsx         # Cognito token storage, session refresh, /api/v1/me profile & role helpers
├── store/
│   └── workspaceStore.tsx      # Shared banner notifications (success/error)
├── services/
│   ├── api.ts                  # Typed HTTP client with Bearer JWT + X-Tenant-Slug headers
│   └── interceptors.ts         # Auto token refresh / 401 handling
├── routes/
│   ├── AppRoutes.tsx           # Hash-based tab router (#dashboard, #papers, #assistant, etc.)
│   └── ProtectedRoute.tsx      # Login screen + multi-school selector when unauthenticated
├── types/
│   └── common.ts               # AppTab union & AuthSession types
├── components/
│   ├── common/                 # AlertBanner, Badge, Button, Card, FormattedText, Input, Loader
│   └── layout/                 # Sidebar, Header, Footer
└── features/                   # 21 feature directories (auth + 20 workspace tabs)
    ├── ai/                     # VidyaSetu AI Assistant chat panel (clean formatted output)
    ├── assignments/            # Homework assignments + AI homework draft
    ├── attendance/             # Teacher class session marking & student/parent attendance view
    ├── audit/                  # Audit log viewer
    ├── auth/                   # Login, EditProfileModal, ChangePasswordModal
    ├── catalog/                # Subjects & standard INR fee templates
    ├── classes/                # School classes & class teachers
    ├── dashboard/              # Role-tailored KPI cards & quick navigation
    ├── enrollments/            # Student enrollment & parent linking (single & bulk)
    ├── events/                 # School academic calendar
    ├── exams/                  # Marks entry & CBSE report cards
    ├── fees/                   # INR fee billing, bulk class billing & receipts
    ├── leaves/                 # Leave submission & teacher/principal approval
    ├── library/                # Library book catalog, loans & returns
    ├── notices/                # Notice board management & feed
    ├── papers/                 # AI Question Paper upload (image/PDF/Word), review & student interactive quizzes
    ├── platform/               # Super Admin school & school-admin management
    ├── remarks/                # Teacher PTM remarks (+ AI draft) & parent acknowledgments
    ├── schoolUsers/            # School Admin user & role management
    ├── tickets/                # Helpdesk support tickets (+ AI reply draft)
    └── timetable/              # Weekly class timetable & teacher schedule
```

## Routing & Proxy

- **Hash Navigation:** Managed in [AppRoutes.tsx](file:///Users/dhiraj/Desktop/deep/github/school-management-system/frontend/src/routes/AppRoutes.tsx) via `window.location.hash` across all `20` `AppTab` views (`#dashboard`, `#platform`, `#school_users`, `#classes`, `#enrollments`, `#timetable`, `#attendance`, `#leaves`, `#exams`, `#papers`, `#assignments`, `#remarks`, `#fees`, `#library`, `#catalog`, `#calendar`, `#notices`, `#tickets`, `#assistant`, `#audit`).
- **Dev Proxy:** Configured in [vite.config.ts](file:///Users/dhiraj/Desktop/deep/github/school-management-system/frontend/vite.config.ts) to forward `/api` requests from `:5173` to `http://localhost:8080`.
