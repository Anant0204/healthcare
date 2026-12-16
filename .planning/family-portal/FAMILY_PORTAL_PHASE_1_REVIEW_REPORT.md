# Beaumont Connect Family Portal — Phase 1 Cross-Document Review Report

**Date:** 2026-12-16  
**Status:** Design Review Complete (STRICT DESIGN-ONLY — Zero code, schema, migration, or database changes)  
**Baseline Verified Against:** `backend/prisma/schema.prisma`, `backend/src/`, `frontend/src/`, and `.planning/audit/COMPLETE-AUDIT-REPORT.md` *(confirming `BEAUMONT_CONNECT_FRESH_PROJECT_AUDIT.md` is not present on disk)*.

---

## 1. Issues Found During Cross-Document Review

1. **Model Count Mismatch:** `FAMILY_PORTAL_PHASE_1_ARCHITECTURE.md` stated 13 tables in the diagram and `FAMILY_PORTAL_DATABASE_DESIGN.md` stated 13 proposed models in Section 3 while actually defining 16 models (and omitting password-reset/email-change token persistence).
2. **Missing Verification & Withdrawal Actor Fields:** `FamilyConsentRecord` lacked `verifiedById`/`verifiedBy`, `verifiedAt`, and `withdrawnById`/`withdrawnBy`; `ServiceUserFamilyLink` lacked the `revokedBy` relation on `User`.
3. **Missing Inverse Relations:** `User`, `ServiceUser`, and `CarePlan` lacked explicit inverse relation fields for the new Family Portal models.
4. **Notification Privacy Gap:** `FamilyNotification` previously only checked `familyAccountId`, allowing service-user notifications to remain readable after a link was suspended/revoked, consent was withdrawn, or module permission was turned off.
5. **Storage Modeling Ambiguity:** Neither document explicitly resolved whether `StorageObject` should be a separate table or owned directly by `FamilySharedDocument`.
6. **Cascade Risk on Consent Evidence:** `FamilyConsentRecord.link` previously used `onDelete: Cascade`; `onDelete: Restrict` is required to preserve regulatory consent evidence.
7. **Missing API Endpoints:** Forgot/reset password, profile email-change verification, staff inbox/reply, appointment update/cancel, activity update/visibility, document publish/withdraw, and independent `FEEDBACK` vs `CONCERNS` endpoints/gates were incomplete.

---

## 2. Corrections Made Across All Three Documents

1. **Reconciled Model Count to 17 Models:** Added `FamilyAccountToken` (`PASSWORD_RESET`, `EMAIL_CHANGE`) and numbered all 17 models explicitly in `FAMILY_PORTAL_DATABASE_DESIGN.md` and `FAMILY_PORTAL_PHASE_1_ARCHITECTURE.md`.
2. **Hardened Consent & Legal Authority Schema:** Added `verifiedById`, `verifiedBy`, `verifiedAt`, `withdrawnById`, `withdrawnBy`, and `onDelete: Restrict` on `FamilyConsentRecord`, plus `revokedBy` on `ServiceUserFamilyLink`, and explicit per-module sensitivity rules.
3. **Added Bidirectional Inverse Relations:** Documented every inverse relation field required on `User`, `ServiceUser`, and `CarePlan` in `FAMILY_PORTAL_DATABASE_DESIGN.md` Section 3.
4. **Secured `FamilyNotification`:** Added `linkId` + `serviceUserId` to `FamilyNotification`, required generic non-PHI titles/messages, and enforced active link + `GRANTED` consent + module `canView` on both `GET /api/family/notifications` and `PATCH .../read`.
5. **Resolved Storage Decision:** Documented that `FamilySharedDocument` directly owns storage metadata (`storageProvider`, `storageKey`, `checksumSha256`, `mimeType`, `sizeBytes`) without a separate `StorageObject` table.
6. **Completed Full API Coverage:** Added all missing auth, profile email-change, staff inbox, appointment, activity, document lifecycle, and independent `FEEDBACK` / `CONCERNS` endpoints with exact methods, routes, gates, and validation rules in `FAMILY_PORTAL_API_DESIGN.md`.

---

## 3. Complete API & Model Coverage Summary

- **Updated Model Count:** **17 new Prisma models** (`FamilyAccount`, `FamilyRefreshToken`, `FamilyAccountToken`, `ServiceUserFamilyLink`, `FamilyInvitation`, `FamilyConsentRecord`, `ServiceUserFamilyPermission`, `FamilyCareUpdate`, `FamilyCarePlanShare`, `ServiceUserAppointment`, `ServiceUserActivity`, `FamilySharedDocument`, `FamilyConversation`, `FamilyMessage`, `FamilyNotification`, `FamilyFeedbackItem`, `FamilyAuditLog`).
- **Complete API Coverage:**
  - **Family Portal (`/api/family/*`):** 26 endpoints (Auth/Reset/Profile: 11, Dashboard/Notifications: 3, Service-User Scoped Modules: 12).
  - **Staff Family Governance (`/api/staff/family/*`):** 27 endpoints (Links/Invites/Consent/Permissions: 6, Updates/Plan Shares/Appointments/Activities/Documents: 16, Staff Inbox/Feedback Triage/Audit Logs: 5).

---

## 4. Security & Privacy Review

- **Identity Isolation:** Separate `FamilyAccount` + `FamilyRefreshToken` + `FamilyAccountToken` + `br_family_refresh` cookie + `tokenType: 'FAMILY'` JWT claim.
- **Zero Auto-Sharing:** `DailyCareNote`, `RiskAssessment`, `MAR`, and raw `CarePlan` are never queried by `/api/family/*`.
- **Cross-Link & Cross-Client Isolation:** Every service-user route checks `(familyAccountId, serviceUserId)` link + `GRANTED` consent + module permission; conversations and feedback/concerns additionally verify `linkId === verifiedLink.id`.
- **File Security:** Private storage outside webroot, MIME/size allowlist, `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, and `FamilyAuditLog` on every download.

---

## 5. Final Implementation Dependencies & Open Decisions Requiring Approval Before Phase 2

### Decisions Requiring Approval Before Phase 2
1. **Binary File Storage Provider:** Confirm whether Phase 2 will use **S3-compatible object storage** (recommended for Railway/cloud deployments with ephemeral filesystems) or **local private disk** (`LOCAL_PRIVATE` for single-VPS deployments).
2. **Email Delivery Provider for Invites, Resets & Email Changes:** Confirm SMTP / transactional email provider (e.g., Resend, SendGrid, Postmark, or Nodemailer SMTP) for delivering `FamilyInvitation` and `FamilyAccountToken` links.
3. **Staff Permission Strategy for Family Governance:** Confirm whether staff-side family endpoints (`/api/staff/family/*`) should reuse existing `service_users:edit` / `care_plans:edit` permissions or introduce additive permissions (`family_portal:manage`, `family_portal:communicate`) in `seed.js` (keeping existing staff permissions untouched).
4. **Notification Retention Window:** Confirm retention/cleanup period for read `FamilyNotification` items and expired `FamilyRefreshToken` / `FamilyAccountToken` rows (e.g., 90 days for read notifications, 30 days for expired/revoked tokens).

### Phase 1 Approval Checklist
- [ ] Updated 17-model database design & inverse relations approved (`FAMILY_PORTAL_DATABASE_DESIGN.md`).
- [ ] `FamilySharedDocument` direct storage metadata decision (no `StorageObject` table) approved.
- [ ] Hardened consent/capacity/legal-authority (`verifiedById`, `verifiedAt`, single-current-consent partial index) approved.
- [ ] Link- + consent- + permission-gated `FamilyNotification` security model approved.
- [ ] Complete 53-endpoint API design (`/api/family/*` + `/api/staff/family/*`) approved (`FAMILY_PORTAL_API_DESIGN.md`).
- [ ] Decisions 1–4 above confirmed before starting Phase 2 implementation.
