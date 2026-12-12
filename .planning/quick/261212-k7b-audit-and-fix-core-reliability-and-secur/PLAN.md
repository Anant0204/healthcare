---
quick_id: 261212-k7b
slug: audit-and-fix-core-reliability-and-secur
date: 2026-12-12
status: in_progress
---

# Quick Task: Audit and Fix Core Reliability and Security Gaps

## Scope
1. Add a top-level React `ErrorBoundary` (`frontend/src/components/common/ErrorBoundary.jsx`) and wrap `<AppRoutes />` in `frontend/src/App.jsx`.
2. Add an `AbortController` request timeout (15s) to `frontend/src/services/apiClient.js` so hung API calls do not leave UI spinners stuck indefinitely.
3. Revoke active `RefreshToken` rows inside a transaction in `backend/src/services/userService.js` when a user is deactivated (`isActive: false`) or has their `roleId` changed.
4. Enforce `http://` / `https://` URL validation on `externalDocumentUrl` in `backend/src/validators/policyValidators.js`.
5. Verify with `frontend` build + unit tests and `backend` syntax/validator checks.
