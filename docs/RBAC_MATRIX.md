# RBAC Matrix (Phase 2)

> **Provisional Notice:** The client has not yet confirmed the final organizational role hierarchy. Roles and permissions are configurable via PostgreSQL (`roles`, `permissions`, `role_permissions`) and `/api/roles` so they can be adjusted without code rewrites.

## Implemented Permission Keys

- `dashboard:view` — Management Dashboard
- `hr:view` — HR Management
- `staff_records:view` — Staff Records
- `recruitment:view` — Recruitment Management
- `training:view` — Training & Development
- `compliance:view` — Compliance Management
- `policies:view` — Policies & Procedures
- `audits:view` — Audits & Inspections
- `care_plans:view` — Care Plans
- `risk_assessments:view` — Risk Assessments
- `daily_care_notes:view` — Daily Care Notes
- `medication_records:view` — Medication Records (MAR)
- `action_plans:view` — Action Plans
- `users:manage` — User Management
- `roles:manage` — Roles & Permissions

## Provisional Seeded Roles (`backend/prisma/seed.js`)

| Role | Scope |
| --- | --- |
| `ADMIN` | All 15 permissions (including `users:manage`, `roles:manage`) |
| `CARE_MANAGER` | All 13 business module view permissions (provisional) |
| `NURSE` | `dashboard:view`, `policies:view`, `care_plans:view`, `risk_assessments:view`, `daily_care_notes:view`, `medication_records:view`, `action_plans:view` (provisional) |
| `CARE_WORKER` | `dashboard:view`, `policies:view`, `care_plans:view`, `daily_care_notes:view` (provisional) |
| `DEMO` | Strictly read-only `*:view` permissions for the 13 scoped modules (no `users:manage` or `roles:manage`) |
