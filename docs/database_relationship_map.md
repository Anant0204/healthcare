# Beaumont Ridge — Database & Module Relationship Map (Pre-Phase 3 Audit)

**Audit Type:** Read-Only Architecture & Schema Audit (No code, schema, migrations, or database data modified)  
**Source Inspected:**
- `backend/prisma/schema.prisma`
- `backend/prisma/migrations/20261211071205_phase2_auth_rbac/migration.sql`
- `backend/src/controllers/` (`authController.js`, `dashboardController.js`, `healthController.js`, `roleController.js`, `userController.js`)
- `backend/src/routes/` (`index.js`, `authRoutes.js`, `dashboardRoutes.js`, `healthRoutes.js`, `roleRoutes.js`, `userRoutes.js`)
- `backend/src/middleware/auth.js` & `backend/src/services/authService.js`
- `frontend/src/modules/` (`auth/`, `dashboard/`, `admin/`, `placeholder/`) & `frontend/src/utils/navigation.js`

---

## 1. Existing Database Models Audit (5 Tables)

Only foundational identity, RBAC, and session-rotation tables currently exist in PostgreSQL (applied via migration `20261211071205_phase2_auth_rbac`).

### 1.1 `Role` (`roles`)
1. **Purpose:** Stores configurable organizational roles (currently seeded provisionally as `ADMIN`, `CARE_MANAGER`, `NURSE`, `CARE_WORKER`).
2. **Fields & Primary Key:**
   - `id` (`String`, UUID, `@id`)
   - `name` (`String`, `@unique`)
   - `description` (`String?`)
   - `isSystem` (`Boolean`, default `false`)
   - `createdAt`, `updatedAt` (`DateTime`)
3. **Foreign Keys & Relationships:**
   - One-to-many with `User` (`users User[]`)
   - Many-to-many with `Permission` via `RolePermission` (`permissions RolePermission[]`)
4. **Modules Using This Data:** Authentication (`authService.js`, `auth.js`), User Management (`userService.js`), Role Management (`roleService.js`), Management Dashboard (`dashboardService.js` `totalRoles` count).
5. **Reusable in Phases 3–8?** **Yes.** All future business modules can reuse `Role` for coarse-grained role assignment without modifying this table.

### 1.2 `Permission` (`permissions`)
1. **Purpose:** Stores granular permission keys controlling access to modules and administrative actions (15 keys seeded).
2. **Fields & Primary Key:**
   - `id` (`String`, UUID, `@id`)
   - `key` (`String`, `@unique`, e.g., `dashboard:view`, `care_plans:view`, `users:manage`)
   - `module` (`String`)
   - `description` (`String?`)
   - `createdAt`, `updatedAt` (`DateTime`)
3. **Foreign Keys & Relationships:**
   - Many-to-many with `Role` via `RolePermission` (`roles RolePermission[]`)
4. **Modules Using This Data:** Role Management (`roleService.js`), Auth Middleware (`requirePermissions`), Frontend Navigation (`navigation.js` / `Sidebar.jsx` / `PermissionRoute.jsx`).
5. **Reusable in Phases 3–8?** **Yes.** New action-level keys (e.g., `care_plans:edit`, `mar:administer`, `staff:archive`) can be added as rows in `permissions` without schema changes.

### 1.3 `RolePermission` (`role_permissions`)
1. **Purpose:** Join table mapping which `Permission` keys belong to each `Role`.
2. **Fields & Primary Key:**
   - `roleId` (`String`)
   - `permissionId` (`String`)
   - `createdAt` (`DateTime`)
   - **Composite Primary Key:** `@@id([roleId, permissionId])`
   - **Index:** `@@index([permissionId])`
3. **Foreign Keys & Relationships:**
   - `roleId` → `roles.id` (`onDelete: Cascade`)
   - `permissionId` → `permissions.id` (`onDelete: Cascade`)
4. **Modules Using This Data:** Auth (`authenticate`, `loginUser`, `loginDemoUser`, `refreshUserSession`) and Role Management (`roleService.js`).
5. **Reusable in Phases 3–8?** **Yes.** Fully reusable as-is.

### 1.4 `User` (`users`)
1. **Purpose:** Stores authenticated system accounts, credentials (`passwordHash`), active status, and last login timestamp.
2. **Fields & Primary Key:**
   - `id` (`String`, UUID, `@id`)
   - `email` (`String`, `@unique`)
   - `passwordHash` (`String`)
   - `firstName` (`String`)
   - `lastName` (`String`)
   - `isActive` (`Boolean`, default `true`)
   - `roleId` (`String`)
   - `lastLoginAt` (`DateTime?`)
   - `createdAt`, `updatedAt` (`DateTime`)
   - **Index:** `@@index([roleId])`
3. **Foreign Keys & Relationships:**
   - `roleId` → `roles.id` (`onDelete: Restrict`)
   - One-to-many with `RefreshToken` (`refreshTokens RefreshToken[]`)
4. **Modules Using This Data:** Authentication (`/api/auth/*`), User Management (`/api/users`), Management Dashboard (`totalUsers`, `activeUsers`, `recentActivities` from `lastLoginAt`).
5. **Reusable in Phases 3–8?** **Yes (as the identity/auth anchor).** Future `Staff` records, `DailyCareNote`, `MedicationRecord`, `Audit`, `ActionPlan`, etc. should reference `User.id` for `createdById` / `updatedById` / `reviewedById` audit trails, and `Staff.userId` (optional 1:1) if a staff member has system login access.

### 1.5 `RefreshToken` (`refresh_tokens`)
1. **Purpose:** Stores SHA-256 hashes of issued refresh JWTs for rotation, logout revocation, and replay/reuse detection (`familyId`).
2. **Fields & Primary Key:**
   - `id` (`String`, UUID, `@id`)
   - `tokenHash` (`String`, `@unique`)
   - `familyId` (`String`)
   - `userId` (`String`)
   - `expiresAt` (`DateTime`)
   - `revokedAt` (`DateTime?`)
   - `replacedByTokenHash` (`String?`)
   - `userAgent`, `ipAddress` (`String?`)
   - `createdAt` (`DateTime`)
   - **Indexes:** `@@index([userId])`, `@@index([familyId])`, `@@index([expiresAt])`
3. **Foreign Keys & Relationships:**
   - `userId` → `users.id` (`onDelete: Cascade`)
4. **Modules Using This Data:** Authentication (`/api/auth/login`, `/api/auth/demo-login`, `/api/auth/refresh`, `/api/auth/logout`).
5. **Reusable in Phases 3–8?** **Yes.** Session/security infrastructure is complete and reusable across all phases.

---

## 2. Existing API & Frontend Surface Audit

- **Backend Routes (`/api`):**
  - `/api/health` (`healthController.js`) — Public health & DB connectivity check.
  - `/api/auth/*` (`authController.js`) — `POST /login`, `POST /demo-login`, `POST /refresh`, `POST /logout`, `GET /me`.
  - `/api/users/*` (`userController.js`) — `GET /`, `POST /`, `PATCH /:id` (guarded by `authenticate`, `rejectDemoWrites`, `users:manage`).
  - `/api/roles/*` (`roleController.js`) — `GET /`, `GET /permissions`, `POST /`, `PUT /:id/permissions` (guarded by `authenticate`, `rejectDemoWrites`, `roles:manage`).
  - `/api/dashboard/summary` (`dashboardController.js`) — Returns real `User`/`Role` counts + `module_pending` placeholders for unimplemented modules.
- **Frontend Modules (`frontend/src/modules/`):**
  - `auth/LoginPage.jsx`, `auth/AccessDeniedPage.jsx`
  - `dashboard/DashboardPage.jsx`
  - `admin/UsersPage.jsx`, `admin/RolesPage.jsx`
  - `placeholder/ModulePlaceholderPage.jsx` (serves all non-dashboard placeholder routes in the 8-menu sidebar: `Staff & HR`, `Service Users`, `Care Plans & Risk`, `Daily Care Notes`, `Medication (MAR)`, `Compliance & Governance`, `Reports`).

---

## 3. Existing vs. Missing Relationship Matrix

| Domain Connection | Existing in Schema? | Current State | Missing Relationships / Entities |
| --- | --- | --- | --- |
| **User ↔ Role ↔ Permission** | **Yes** | `User.roleId → Role.id`; `RolePermission` join to `Permission`; `RefreshToken.userId → User.id` | None for Phase 2 foundation. |
| **Staff ↔ User Accounts, Training, Attendance, Rotas, Care Notes, MAR** | **No** (Missing) | Only `User` exists; no `Staff` HR entity exists yet. | Missing `StaffProfile` (optional `userId → User.id`), `TrainingRecord` (`staffId → StaffProfile.id`), `RecruitmentRecord`. Note: `Attendance` & `Rotas` are not in the current 13-module placeholder routes and require client confirmation before schema design. `DailyCareNote.recordedById` and `MedicationAdministration.administeredById` will link to `StaffProfile` / `User`. |
| **Service Users ↔ Care Plans, Risk Assessments, Daily Notes, Appointments, Medication, Incidents** | **No** (Missing) | Route `/service-users` is a placeholder only; no `ServiceUser` table exists. | Missing `ServiceUser` core table, plus child tables `CarePlan`, `RiskAssessment`, `DailyCareNote`, `MedicationRecord` / `MedicationAdministration` (all referencing `serviceUserId → ServiceUser.id`). `Appointments` and `Incidents` are not yet defined as separate modules and require scope confirmation. |
| **Audits ↔ Findings ↔ Corrective Actions** | **No** (Missing) | `/audits` and `/action-plans` are placeholder routes only. | Missing `Audit`, `AuditFinding` (`auditId → Audit.id`), and `ActionPlan` (`findingId → AuditFinding.id`, `assignedToUserId → User.id`). |
| **Invoices ↔ Payments** | **No** (Missing & **Out of Scope**) | Not in `schema.prisma`, API, or sidebar. | **Out of Client Scope:** Phase 1 & 2 requirements explicitly exclude Finance, Accounting, and Billing. Do not add unless client scope is formally expanded. |
| **Suppliers ↔ Expenses** | **No** (Missing & **Out of Scope**) | Not in `schema.prisma`, API, or sidebar. | **Out of Client Scope:** Phase 1 & 2 requirements explicitly exclude Supplier Management and Accounting. Do not add unless client scope is formally expanded. |
| **Existing Records ↔ Reports & Dashboards** | **Partial** | `dashboardService.js` queries `User` (`totalUsers`, `activeUsers`, `lastLoginAt`) and `Role` (`totalRoles`). All 9 operational widgets return `module_pending`. | Missing aggregation queries from future `StaffProfile`, `ServiceUser`, `TrainingRecord`, `ComplianceDocument`, `Audit`, `ActionPlan`, and `MedicationRecord` tables into `/api/dashboard/summary` and `/api/reports/*`. |

---

## 4. Minimum Recommended Schema Changes for Phases 3–8 (Approved Wireframe Scope)

Do **not** create these tables until their respective phase workflows are approved:

1. **Workforce & HR (Phase 3/4):**
   - `StaffProfile` (`id`, `userId?` unique FK → `User.id`, `employeeCode`, `jobTitle`, `employmentStatus`, `startDate`, `isActive`)
   - `RecruitmentApplication` (`id`, `candidateName`, `roleApplied`, `stage`, `status`)
   - `TrainingRecord` (`id`, `staffId` FK → `StaffProfile.id`, `courseName`, `completedAt`, `expiresAt`, `status`)
2. **Service Users & Clinical Care (Phase 5/6):**
   - `ServiceUser` (`id`, `referenceCode`, `firstName`, `lastName`, `dateOfBirth`, `status` e.g. `ACTIVE` / `ARCHIVED`)
   - `CarePlan` (`id`, `serviceUserId` FK → `ServiceUser.id`, `title`, `reviewDate`, `status`, `createdById` FK → `User.id`)
   - `RiskAssessment` (`id`, `serviceUserId` FK → `ServiceUser.id`, `category`, `riskLevel`, `reviewDate`, `createdById` FK → `User.id`)
   - `DailyCareNote` (`id`, `serviceUserId` FK → `ServiceUser.id`, `recordedById` FK → `User.id`, `noteText`, `parentNoteId?` self-FK for non-destructive corrections)
   - `MedicationSchedule` & `MedicationAdministration` (`serviceUserId` FK → `ServiceUser.id`, `administeredById` FK → `User.id`, `administeredAt`, `status`)
3. **Governance, Compliance & Audits (Phase 7/8):**
   - `PolicyDocument` (`id`, `title`, `version`, `reviewDate`, `status`)
   - `ComplianceRecord` (`id`, `category`, `status`, `dueDate`)
   - `Audit` → `AuditFinding` (`auditId` FK → `Audit.id`) → `ActionPlan` (`findingId?` FK → `AuditFinding.id`, `ownerId` FK → `User.id`, `status`, `dueDate`)
4. **Cross-Cutting Audit Trail:**
   - Reuse `User.id` across all clinical, HR, and governance tables for `createdById` / `updatedById` accountability, and add `AuditLog` (`actorUserId` FK → `User.id`, `entityType`, `entityId`, `action`, `createdAt`) when clinical/MAR phases begin.

