# Beaumont Connect Family Portal — Phase 1 API Design (Validated & Complete)

**Date:** 2026-12-16  
**Status:** Proposed Design Only (STRICT DESIGN-ONLY — Zero routes, controllers, or middleware modified)

---

## 1. Namespace & Enforcement Rules

- **Family APIs (`/api/family/*`):** `authenticateFamily` (requires `tokenType === 'FAMILY'`, `aud === 'beaumont-family'`, `FamilyAccount.status === 'ACTIVE'`). Staff JWTs rejected (`401`).
- **Staff Family Governance APIs (`/api/staff/family/*`):** Existing staff `authenticate` + `rejectDemoWrites` + staff permission middleware. Family JWTs rejected (`401`).
- **Service-User Gate (`requireFamilyLinkAccess(moduleKey, { requireInteract })`):**
  1. `ServiceUserFamilyLink` for `(req.familyAccount.id, req.params.serviceUserId)` has `status === 'ACTIVE'`.
  2. Current `FamilyConsentRecord` (`isCurrent === true`) has `consentStatus === 'GRANTED'` (and `verifiedById != null && verifiedAt != null` for `CARE_PLANS`/`DOCUMENTS`).
  3. `ServiceUserFamilyPermission` for `(link.id, moduleKey)` has `canView === true` (and `canInteract === true` if `requireInteract`).

---

## 2. Family Portal Endpoints (`/api/family/*`)

### A. Authentication, Password Reset & Profile Email Verification
| Method | Full Route | Auth / Gate | Validation & Response Behavior |
| --- | --- | --- | --- |
| `POST` | `/api/family/auth/accept-invite` | Public + Rate Limit | Zod: `token`, `password` (12+ chars, upper/lower/number). Activates `FamilyAccount` & `ServiceUserFamilyLink`, marks invite `acceptedAt`, logs `FamilyAuditLog` -> `200` + session |
| `POST` | `/api/family/auth/login` | Public + Rate Limit | Zod: `email`, `password`. Checks `status === 'ACTIVE'` and lockout (`lockedUntil`). Returns `200` `{ accessToken, familyAccount }` + `br_family_refresh` cookie |
| `POST` | `/api/family/auth/refresh` | Cookie + Rate Limit | Atomic `FamilyRefreshToken` rotation (`revokedAt: null`); reuse revokes `familyId` -> `401 REFRESH_TOKEN_REUSED` |
| `POST` | `/api/family/auth/logout` | Cookie / Family Auth | Revokes refresh token, clears `br_family_refresh` -> `200` |
| `POST` | `/api/family/auth/forgot-password` | Public + Rate Limit | Zod: `email`. Always returns `200` generic message; creates `FamilyAccountToken` (`PASSWORD_RESET`, 1h expiry) if active |
| `POST` | `/api/family/auth/reset-password` | Public + Rate Limit | Zod: `token`, `newPassword` (12+ chars). Updates `passwordHash`, marks token `usedAt`, revokes all `FamilyRefreshToken`s -> `200` |
| `GET` | `/api/family/auth/me` | `authenticateFamily` | Returns `FamilyAccount` + active links with `consentStatus` and per-module permissions |
| `GET` | `/api/family/profile` | `authenticateFamily` | Returns own contact details & `preferredContactMethod` |
| `PATCH` | `/api/family/profile` | `authenticateFamily` | Zod: `phone`, `addressLine1`, `city`, `postcode`, `preferredContactMethod` (non-empty refine) -> `200` |
| `POST` | `/api/family/profile/email-change-request` | `authenticateFamily` + Rate Limit | Zod: `newEmail`, `currentPassword`. Creates `FamilyAccountToken` (`EMAIL_CHANGE`, `pendingEmail`, 24h expiry) -> `200` |
| `POST` | `/api/family/profile/email-change-confirm` | `authenticateFamily` | Zod: `token`. Updates `FamilyAccount.email`, marks `usedAt`, revokes all `FamilyRefreshToken`s, logs `FamilyAuditLog` -> `200` |

### B. Family Dashboard & Secure Notifications
| Method | Full Route | Auth / Gate | Validation & Response Behavior |
| --- | --- | --- | --- |
| `GET` | `/api/family/dashboard` | `authenticateFamily` | Returns cards **only** for links where `status === 'ACTIVE'` AND `consentStatus === 'GRANTED'` AND module `canView === true` |
| `GET` | `/api/family/notifications` | `authenticateFamily` | Filters `familyAccountId === req.familyAccount.id` **AND** (`linkId IS NULL` OR (`link.status === 'ACTIVE'` AND `currentConsent.consentStatus === 'GRANTED'` AND `permission(linkId, module).canView === true`)) |
| `PATCH` | `/api/family/notifications/:notificationId/read` | `authenticateFamily` | Verifies `familyAccountId` ownership + active link/consent/permission gate; marks `readAt` -> `200` (or `403`/`404`) |

### C. Service-User Scoped Family Endpoints (`/api/family/service-users/:serviceUserId/*`)
| Method | Full Route | Gate | Validation & Response Behavior |
| --- | --- | --- | --- |
| `GET` | `/api/family/service-users/:serviceUserId/care-updates` | `CARE_UPDATES` (`canView`) | Paginated `PUBLISHED` `FamilyCareUpdate` rows |
| `GET` | `/api/family/service-users/:serviceUserId/care-plans` | `CARE_PLANS` (`canView`) + verified consent | Paginated `PUBLISHED` `FamilyCarePlanShare` rows (curated summary only) |
| `GET` | `/api/family/service-users/:serviceUserId/appointments` | `APPOINTMENTS` (`canView`) | `ServiceUserAppointment` where `shareWithFamily = true` (`internalNote` omitted) |
| `GET` | `/api/family/service-users/:serviceUserId/activities` | `ACTIVITIES` (`canView`) | `ServiceUserActivity` where `visibility = 'AUTHORISED_FAMILY'` |
| `GET` | `/api/family/service-users/:serviceUserId/documents` | `DOCUMENTS` (`canView`) + verified consent | `PUBLISHED` `FamilySharedDocument` metadata |
| `GET` | `/api/family/service-users/:serviceUserId/documents/:docId/download` | `DOCUMENTS` (`canView`) + verified consent | Streams private file (`Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`) + logs `FamilyAuditLog` |
| `GET` | `/api/family/service-users/:serviceUserId/conversations` | `MESSAGES` (`canView`) | Scoped strictly to `linkId === verifiedLink.id` (cross-link isolation) |
| `POST` | `/api/family/service-users/:serviceUserId/conversations` | `MESSAGES` (`canInteract`) | Creates `FamilyConversation` + initial `FamilyMessage` (`senderType: 'FAMILY'`) |
| `GET` | `/api/family/service-users/:serviceUserId/conversations/:convId/messages` | `MESSAGES` (`canView`) | Verifies `conv.linkId === verifiedLink.id && conv.serviceUserId === serviceUserId` (`403` otherwise); sets `readByFamilyAt` |
| `POST` | `/api/family/service-users/:serviceUserId/conversations/:convId/messages` | `MESSAGES` (`canInteract`) | Verifies `conv.linkId === verifiedLink.id && !conv.isClosed`; appends `FamilyMessage` |
| `GET` | `/api/family/service-users/:serviceUserId/feedback` | `FEEDBACK` (`canView`) | Lists own `linkId` items where `type IN ('COMPLIMENT', 'SUGGESTION')` |
| `POST` | `/api/family/service-users/:serviceUserId/feedback` | `FEEDBACK` (`canInteract`) | Zod: `type: enum('COMPLIMENT','SUGGESTION')`, `subject`, `description` |
| `GET` | `/api/family/service-users/:serviceUserId/concerns` | `CONCERNS` (`canView`) | Lists own `linkId` items where `type IN ('QUESTION', 'CONCERN')` |
| `POST` | `/api/family/service-users/:serviceUserId/concerns` | `CONCERNS` (`canInteract`) | Zod: `type: enum('QUESTION','CONCERN')`, `subject`, `description` |

---

## 3. Staff-Side Family Governance Endpoints (`/api/staff/family/*`)

*(All routes require staff `authenticate` + `rejectDemoWrites` + staff permissions)*

| Method | Full Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/staff/family/service-users/:serviceUserId/links` | List all `ServiceUserFamilyLink`s, current consent, and permissions |
| `POST` | `/api/staff/family/service-users/:serviceUserId/links` | Create/reuse `FamilyAccount`, create `ServiceUserFamilyLink` (all modules `false`), send `FamilyInvitation` |
| `POST` | `/api/staff/family/links/:linkId/resend-invite` | Revoke prior unused invite and issue new 72h `FamilyInvitation` |
| `PATCH` | `/api/staff/family/links/:linkId/status` | Suspend or revoke link (`REVOKED` revokes `FamilyRefreshToken`s if no other active links) |
| `POST` | `/api/staff/family/links/:linkId/consent` | Record `FamilyConsentRecord` (`capacityStatus`, `legalAuthorityType`, `verifiedById`, `verifiedAt`, `reviewDate`, `withdrawalReason`); marks prior `isCurrent = false` inside `$transaction` |
| `PUT` | `/api/staff/family/links/:linkId/permissions` | Update `ServiceUserFamilyPermission` flags (blocked unless current consent is `GRANTED` & verified for sensitive modules) |
| `GET` | `/api/staff/family/service-users/:serviceUserId/care-updates` | List all `DRAFT`/`PUBLISHED`/`WITHDRAWN` updates |
| `POST` | `/api/staff/family/service-users/:serviceUserId/care-updates` | Create `FamilyCareUpdate` |
| `PATCH` | `/api/staff/family/care-updates/:updateId/publish` | Publish update + emit `FamilyNotification` |
| `PATCH` | `/api/staff/family/care-updates/:updateId/withdraw` | Withdraw published update |
| `GET` | `/api/staff/family/service-users/:serviceUserId/care-plan-shares` | List care plan shares |
| `POST` | `/api/staff/family/service-users/:serviceUserId/care-plan-shares` | Create curated `FamilyCarePlanShare` |
| `PATCH` | `/api/staff/family/care-plan-shares/:shareId/publish` | Publish approved share + emit `FamilyNotification` |
| `PATCH` | `/api/staff/family/care-plan-shares/:shareId/withdraw` | Withdraw share |
| `GET` | `/api/staff/family/service-users/:serviceUserId/appointments` | List all appointments (including internal notes) |
| `POST` | `/api/staff/family/service-users/:serviceUserId/appointments` | Create `ServiceUserAppointment` (`shareWithFamily` boolean) |
| `PATCH` | `/api/staff/family/appointments/:appointmentId` | Update appointment details or `shareWithFamily` |
| `PATCH` | `/api/staff/family/appointments/:appointmentId/cancel` | Cancel appointment (`status: CANCELLED`, `cancellationReason`) + notify permitted links |
| `GET` | `/api/staff/family/service-users/:serviceUserId/activities` | List all activities |
| `POST` | `/api/staff/family/service-users/:serviceUserId/activities` | Create `ServiceUserActivity` |
| `PATCH` | `/api/staff/family/activities/:activityId` | Update activity details |
| `PATCH` | `/api/staff/family/activities/:activityId/visibility` | Toggle `STAFF_ONLY` / `AUTHORISED_FAMILY` |
| `GET` | `/api/staff/family/service-users/:serviceUserId/documents` | List all `DRAFT`/`PUBLISHED`/`WITHDRAWN` shared documents |
| `POST` | `/api/staff/family/service-users/:serviceUserId/documents` | Upload `FamilySharedDocument` (`multipart/form-data`, MIME/size allowlist) |
| `PATCH` | `/api/staff/family/documents/:docId/publish` | Publish document + emit `FamilyNotification` |
| `PATCH` | `/api/staff/family/documents/:docId/withdraw` | Withdraw document |
| `GET` | `/api/staff/family/conversations` | Staff inbox across family conversations (`?serviceUserId=...&unreadOnly=true`) |
| `GET` | `/api/staff/family/conversations/:convId/messages` | List messages & mark `readByStaffAt` |
| `POST` | `/api/staff/family/conversations/:convId/messages` | Staff reply (`senderType: 'STAFF'`) + emit `FamilyNotification` |
| `GET` | `/api/staff/family/feedback` | List & filter feedback/concerns (`?type=...&status=...`) |
| `PATCH` | `/api/staff/family/feedback/:feedbackId` | Update `status`, `staffResponse`, `respondedById`, `respondedAt` |
| `GET` | `/api/staff/family/service-users/:serviceUserId/audit-logs` | View `FamilyAuditLog` history |
