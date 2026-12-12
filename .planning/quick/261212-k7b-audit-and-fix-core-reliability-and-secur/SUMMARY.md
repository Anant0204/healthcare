---
quick_id: 261212-k7b
slug: audit-and-fix-core-reliability-and-secur
date: 2026-12-12
status: complete
---

# Quick Task Summary: Core Reliability & Security Fixes

## Changes Implemented
1. **Top-Level React Error Boundary**
   - Added [`ErrorBoundary`](file:///c:/Users/ASUS/Desktop/healthcare/frontend/src/components/common/ErrorBoundary.jsx) with `"Reload Page"` and `"Go to Dashboard"` recovery actions.
   - Wrapped `<AppRoutes />` in [`App.jsx`](file:///c:/Users/ASUS/Desktop/healthcare/frontend/src/App.jsx) so unhandled render errors no longer blank the entire screen.
2. **Frontend API Request Timeout**
   - Added `fetchWithTimeout` (`AbortController`, 15s default) in [`apiClient.js`](file:///c:/Users/ASUS/Desktop/healthcare/frontend/src/services/apiClient.js) for both `performRefresh` and `apiRequest`.
3. **Refresh Token Revocation on User Deactivation / Role Change**
   - Updated `updateUser` in [`userService.js`](file:///c:/Users/ASUS/Desktop/healthcare/backend/src/services/userService.js) to run inside `prisma.$transaction` and revoke active `RefreshToken` rows (`revokedAt: new Date()`) whenever `isActive === false` or `roleId` is updated.
4. **Strict Policy External URL Validation**
   - Added `optionalHttpUrlSchema` in [`policyValidators.js`](file:///c:/Users/ASUS/Desktop/healthcare/backend/src/validators/policyValidators.js) so `externalDocumentUrl` only accepts `http://` or `https://` URLs (or empty/null).

## Verification
- Frontend production build (`vite build`): passed.
- Frontend unit tests (`node --test tests/*.test.js`): passed (6/6).
- Backend syntax & `createPolicySchema` URL validation check: passed (`https://` accepted, `javascript:` rejected, empty normalized to `null`).
- Backend live PostgreSQL integration tests (`backend/tests/*.test.js`): cannot run inside the sandboxed environment (`fetch failed` on local loopback).
