# Project Roadmap

**Milestone:** v1.1 — Production Hardening, Client Feature Completion & Automated QA  
**Source Audit:** [COMPLETE-AUDIT-REPORT.md](file:///c:/Users/ASUS/Desktop/healthcare/.planning/audit/COMPLETE-AUDIT-REPORT.md)

---

## Phase 9: Security, RBAC & Concurrency Hardening
**Goal:** Resolve all `CRITICAL` and `HIGH` security, RBAC, DB concurrency, query filter, and UI primitive bugs (`BUG-001` – `BUG-012`).  
**Plans:**
- [09-01-PLAN.md](file:///c:/Users/ASUS/Desktop/healthcare/.planning/phases/09-security-rbac-concurrency/09-01-PLAN.md) — Rate limiting, DB partial unique indexes, Dashboard RBAC scoping, Admin lockout & Seed protection
- [09-02-PLAN.md](file:///c:/Users/ASUS/Desktop/healthcare/.planning/phases/09-security-rbac-concurrency/09-02-PLAN.md) — Query/Date fixes, Token rotation race, Email sync guards, and Frontend `<Button asChild>` primitive

## Phase 10: Validation, Optimistic Locking & Performance
**Goal:** Resolve all `MEDIUM` validation, error-mapping, concurrency, and frontend bundle/UX issues (`BUG-013` – `BUG-024`).  
**Plans:**
- [10-01-PLAN.md](file:///c:/Users/ASUS/Desktop/healthcare/.planning/phases/10-validation-locking-performance/10-01-PLAN.md) — ErrorHandler `P2003`/`P2023`, Nullable date clearing, `PATCH` refines, Version CAS, MAR correction filter, Frontend lazy-loading & KPI fixes

## Phase 11: Client Feature Completion
**Goal:** Implement remaining client-promised modules: Reports & Analytics (`/reports`), Notifications & Reminders (`/notifications`), Settings (`/settings`), and `createRole` / User Edit UI.  
**Plans:**
- [11-01-PLAN.md](file:///c:/Users/ASUS/Desktop/healthcare/.planning/phases/11-client-feature-completion/11-01-PLAN.md) — Backend & Frontend implementation for Reports (with CSV export), Notifications, Settings, and Admin UI completions

## Phase 12: QA Automation, E2E & Polish
**Goal:** Establish automated frontend/E2E testing, align fixtures, and resolve remaining `LOW` technical debt (`BUG-025` – `BUG-036`).  
**Plans:**
- [12-01-PLAN.md](file:///c:/Users/ASUS/Desktop/healthcare/.planning/phases/12-qa-automation-polish/12-01-PLAN.md) — Vitest + RTL, Playwright E2E, ESLint/Prettier, DB indexes, RefreshToken purge, and UI polish
