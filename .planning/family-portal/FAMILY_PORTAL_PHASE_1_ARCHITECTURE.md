# Beaumont Connect Family Portal — Phase 1 Technical Architecture (Validated & Corrected)

**Date:** 2026-12-16  
**Status:** Phase 1 Validated Architecture (STRICT DESIGN-ONLY — Zero code, schema, migration, or database changes)  
**Baseline Reference:** Existing codebase (`backend/src`, `frontend/src`, `backend/prisma/schema.prisma`) and latest available audit [COMPLETE-AUDIT-REPORT.md](file:///c:/Users/ASUS/Desktop/healthcare/.planning/audit/COMPLETE-AUDIT-REPORT.md) *(note: `BEAUMONT_CONNECT_FRESH_PROJECT_AUDIT.md` does not exist on disk; `.planning/audit/COMPLETE-AUDIT-REPORT.md` + direct inspection of `schema.prisma` and `backend/src` serve as the verified baseline)*.

---

## 1. Existing Functionality vs. Proposed Family Portal Functionality

| Layer | Existing Staff System (As-Is) | Proposed Family Portal (Phase 2+ Target) |
| --- | --- | --- |
| **Frontend App** | React 19 + Vite + Tailwind (`frontend/src`), `AuthContext.jsx`, `apiClient.js`, `AppRoutes.jsx` | Dedicated welcoming `/family/*` portal layout (`FamilyLayout`, `FamilyAuthContext`, `familyApiClient.js`) + Staff-side **"Family Portal & Consent"** tab inside `/service-users/:id` (`ServiceUserDetailPage.jsx`) |
| **Authentication** | Staff `User` + `RefreshToken` (`backend/src/services/authService.js`), HS256 JWT + HttpOnly refresh cookie (`/api/auth/*`) | **Separate** `FamilyAccount` + `FamilyRefreshToken` + `FamilyInvitation` + `FamilyAccountToken` (`/api/family/auth/*`), distinct JWT `tokenType: 'FAMILY'` & `aud: 'beaumont-family'`, separate cookie (`br_family_refresh`) |
| **Authorization** | Staff `Role` + `Permission` + `ServiceUserAssignment` (`backend/src/middleware/auth.js`) | Staff RBAC **unchanged**; Family Portal uses **per-link, per-service-user, per-module** `ServiceUserFamilyPermission` + `FamilyConsentRecord` + `LegalAuthorityType` verification gates |
| **Clinical & Care Data** | `ServiceUser`, `CarePlan`, `CarePlanVersion`, `RiskAssessment`, `DailyCareNote`, `MedicationRecord`, `MedicationAdministration` | **Never auto-exposed to family.** Staff explicitly publish curated `FamilyCareUpdate`s and `FamilyCarePlanShare` snapshots; `DailyCareNote`, `RiskAssessment`, and `MAR` remain strictly staff-only |
| **Appointments & Activities** | Not yet modeled | New `ServiceUserAppointment` and `ServiceUserActivity` models (staff-managed, explicit opt-in sharing) |
| **Documents & Storage** | Metadata-only `StaffDocument` / `PolicyDocument` | New `FamilySharedDocument` owning storage metadata directly (no separate `StorageObject` table), private storage outside webroot, authenticated download stream |
| **Messaging, Feedback, Concerns & Notifications** | Not yet implemented | New `FamilyConversation`, `FamilyMessage`, `FamilyNotification` (link + consent + permission gated), `FamilyFeedbackItem` (independent `FEEDBACK` & `CONCERNS` permissions) |
| **Audit Trail** | `createdById`/`updatedById` + version snapshots | Append-only `FamilyAuditLog` (`onDelete: Restrict`/`SetNull`, never hard-deleted) |

---

## 2. High-Level System Architecture

```mermaid
flowchart LR
  subgraph StaffUI["Existing Staff Portal (React/Vite)"]
    SU["/service-users/:id\nFamily Access & Consent Tab"]
    Pub["Publish Care Update /\nApprove Care Plan Share"]
    Inbox["Staff Family Inbox &\nFeedback/Concerns Triage"]
  end

  subgraph FamilyUI["New Family Portal (React/Vite /family/*)"]
    FLogin["/family/login, Accept Invite,\nForgot/Reset Password"]
    FDash["/family Dashboard & Notifications"]
    FMod["Updates | Appointments | Care Plans |\nActivities | Messages | Docs | Feedback | Concerns"]
  end

  subgraph ExpressAPI["Express API (backend/src/app.js)"]
    StaffMW["Existing authenticate +\nrequirePermissions (Unchanged)"]
    FamMW["New authenticateFamily +\nrequireFamilyLinkAccess(module)"]
    StaffSvc["New Staff Family Governance\nServices (/api/staff/family/*)"]
    FamSvc["New Family Portal\nServices (/api/family/*)"]
  end

  subgraph Data["PostgreSQL (Prisma) + Private File Storage"]
    DB[(PostgreSQL:\nExisting + 17 New Family Tables)]
    Obj[(Private File Storage:\nS3 / Encrypted Local)]
  end

  StaffUI --> StaffMW --> StaffSvc --> DB
  FamilyUI --> FamMW --> FamSvc --> DB
  StaffSvc --> Obj
  FamSvc --> Obj
```

---

## 3. Separate Family Authentication & Account Lifecycle

1. **Complete Identity Separation:**
   - Staff authenticate via `User` (`/api/auth/*`); family authenticate via `FamilyAccount` (`/api/family/auth/*`).
   - `authenticateFamily` rejects any JWT missing `tokenType: 'FAMILY'` or `aud: 'beaumont-family'`, and verifies `FamilyAccount.status === 'ACTIVE'` and `lockedUntil` is null/expired.
2. **Invite-Only Onboarding + Password Reset + Email Change Verification:**
   - Staff issue a 72-hour single-use `FamilyInvitation` (SHA-256 `tokenHash`).
   - Forgot/Reset password uses `FamilyAccountToken` (`type: 'PASSWORD_RESET'`, 1-hour expiry, single-use, revokes all `FamilyRefreshToken`s on reset).
   - Email change uses `FamilyAccountToken` (`type: 'EMAIL_CHANGE'`, 24-hour expiry, stores `pendingEmail`, revokes all `FamilyRefreshToken`s on confirmation).
3. **Account & Link Lifecycle:**
   - `FamilyAccountStatus`: `INVITED -> ACTIVE -> SUSPENDED / DEACTIVATED` (soft deactivation only; never hard-deleted so `FamilyAuditLog` and `FamilyMessage` history remain intact).
   - `FamilyLinkStatus`: `PENDING_INVITE -> ACTIVE -> SUSPENDED / REVOKED`. Revoking a link immediately revokes active `FamilyRefreshToken`s if the account has no other `ACTIVE` links.

---

## 4. Critical Consent, Capacity & Legal Authority Architecture

**Core Rule:** A family relationship (`SPOUSE_PARTNER`, `NEXT_OF_KIN`, `CHILD`, etc.) **never** automatically grants access to any service user data.

### Mandatory Verification Conditions Before Enabling Permissions
Every `ServiceUserFamilyLink` has a current `FamilyConsentRecord` (`isCurrent = true`, enforced by partial unique index):
1. **Service User Consent (`HAS_CAPACITY`):**
   - `capacityStatus = HAS_CAPACITY`, `consentStatus = GRANTED`, `legalAuthorityType = SERVICE_USER_CONSENT`, plus `verifiedById` and `verifiedAt` recorded by authorised staff.
2. **Lacks Capacity (`LACKS_CAPACITY_BEST_INTERESTS`):**
   - Requires verified `legalAuthorityType` (`LPA_HEALTH_AND_WELFARE`, `COURT_APPOINTED_DEPUTY`, or `BEST_INTERESTS_DECISION`), `authorityReference` (LPA/Court reference where applicable), `evidenceNotes`, `verifiedById`, and `verifiedAt` **before** enabling any sharing permission.
3. **Capacity Assessment Pending (`ASSESSMENT_PENDING`) or Consent `PENDING` / `DECLINED` / `WITHDRAWN`:**
   - All sharing permissions (`CARE_UPDATES`, `APPOINTMENTS`, `CARE_PLANS`, `ACTIVITIES`, `DOCUMENTS`, `MESSAGES`, `FEEDBACK`, `CONCERNS`, `NOTIFICATIONS`) are **blocked** (`403 CONSENT_WITHDRAWN` or `403 CONSENT_NOT_GRANTED`).
4. **Per-Module Sensitivity Gate:**
   - `CARE_PLANS` & `DOCUMENTS` (highest sensitivity): Require `consentStatus = GRANTED`, `verifiedById != null`, `verifiedAt != null`, and explicit `canView = true` in `ServiceUserFamilyPermission`.
   - `CARE_UPDATES`, `APPOINTMENTS`, `ACTIVITIES`, `MESSAGES`, `NOTIFICATIONS`: Require `consentStatus = GRANTED` and explicit `canView = true`.
   - `FEEDBACK` and `CONCERNS`: Independent module keys (`FEEDBACK` for compliments/suggestions; `CONCERNS` for questions/concerns), each requiring `consentStatus = GRANTED` and its own `canView`/`canInteract` flags.
5. **Consent Withdrawal & Immediate Revocation:**
   - Recording `consentStatus = WITHDRAWN` sets `withdrawnAt`, `withdrawnById`, `withdrawalReason`, marks prior record `isCurrent = false`, logs `FamilyAuditLog`, and **immediately blocks** all service-user endpoints and suppresses service-user notifications (`403 CONSENT_WITHDRAWN`).

---

## 5. Family Notification Security Rules

- `FamilyNotification` is **not** blindly readable by `familyAccountId` alone.
- Every service-user-scoped `FamilyNotification` stores `linkId` (`ServiceUserFamilyLink`) + `serviceUserId` + `module`.
- On `GET /api/family/notifications` and `PATCH /api/family/notifications/:id/read`:
  1. Ownership check: `notification.familyAccountId === req.familyAccount.id`.
  2. Link & consent check: `link.status === 'ACTIVE'` AND `currentConsent.consentStatus === 'GRANTED'`.
  3. Permission check: `ServiceUserFamilyPermission(linkId, notification.module).canView === true`.
- **Non-PHI Payloads:** Notification `title` and `message` must never embed clinical details, diagnoses, or sensitive care notes (e.g., `"A new care update has been published"`).

---

## 6. Privacy Boundary, Staff Integration & Testing Strategy

- **Zero Auto-Sharing:** `DailyCareNote`, `RiskAssessment`, `RiskControlAction`, `MedicationRecord`, `MedicationAdministration`, and raw `CarePlan` fields are **never** queried by `/api/family/*` services.
- **Staff RBAC Unchanged:** Existing staff `Role`/`Permission` definitions remain intact; Phase 2 introduces additive staff family permissions (`family_portal:manage`, `family_portal:communicate`) only upon approval.
- **Testing Strategy:** Unit/integration tests for consent withdrawal (`403`), cross-link/cross-service-user IDOR (`403`), staff/family JWT cross-rejection (`401`), notification suppression on revoked links, invite/reset/email-change token single-use enforcement, and Playwright E2E flows.
