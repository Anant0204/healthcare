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
- `service_users:view` — Service Users (list & profile)
- `service_users:create` — Service Users (create)
- `service_users:edit` — Service Users (edit)
- `service_users:archive` — Service Users (archive/restore status)
- `risk_assessments:view` — Risk Assessments
- `daily_care_notes:view` — Daily Care Notes
- `medication_records:view` — Medication Records (MAR)
- `action_plans:view` — Action Plans
- `users:manage` — User Management
- `roles:manage` — Roles & Permissions

## Provisional Seeded Roles (`backend/prisma/seed.js`)

| Role | Scope |
| --- | --- |
| `ADMIN` | All 19 permissions (including `users:manage`, `roles:manage`, and full `service_users:*`) |
| `CARE_MANAGER` | All 13 module view permissions + `service_users:create`, `service_users:edit`, `service_users:archive` (provisional) |
| `NURSE` | `dashboard:view`, `service_users:view`, `care_plans:view`, `risk_assessments:view`, `daily_care_notes:view`, `medication_records:view` (provisional) |
| `CARE_WORKER` | `dashboard:view`, `care_plans:view`, `daily_care_notes:view` (no unrestricted `service_users:view` until assignment-based access is implemented) |

## Phase 3.1 Governance & Dependency Notes
- **Support Worker Assignment Dependency:** `CARE_WORKER` is intentionally not granted unrestricted `service_users:view` access. Assignment-based caseload scoping is a prerequisite before granting Support Workers access to Service User profiles.
- **Audit History Consideration:** `ServiceUser` stores `createdById`/`createdAt`, `updatedById`/`updatedAt`, and `archivedAt` for basic record accountability. This does **not** provide complete field-level change history (old/new values); a dedicated audit log must be evaluated in the future Governance/Audit phase.
